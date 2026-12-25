/**
 * 按 shapeSpec 填充类型应用 Babylon 材质
 * 路径: frontend/src/utils/shapeFillMaterial.js
 */

import { StandardMaterial, DynamicTexture, Texture } from "@babylonjs/core";
import { hexToColor3 } from "./colorUtils.js";
import { customSolidEnsurePlanarUVs } from "./customSolidMesh.js";
import {
  FILL_TYPE_SOLID,
  FILL_TYPE_GRADIENT,
  FILL_TYPE_TEXTURE,
  FILL_TYPE_IMAGE,
  normalizeFillType,
  createDefaultGradientSpec,
  DEFAULT_FILL_OPACITY,
  DEFAULT_FILL_ANGLE,
  normalizeFillAngle
} from "../constants/shapeFillTypes.js";
import {
  resolveBuiltinTextureUrl,
  resolveBuiltinTextureMeta,
  CUSTOM_TEXTURE_ID
} from "../constants/builtinTextures.js";
import { FILL_TEXTURE_PX_PER_MM } from "../constants/playgroundConstants.js";

const DEFAULT_COLOR = "#64748b";

/** 将 0–100 透明度转为材质 alpha（0 不透明，100 全透明） */
export function fillOpacityToAlpha(fillOpacity) {
  const n = Number(fillOpacity);
  if (!Number.isFinite(n)) {
    return 1 - DEFAULT_FILL_OPACITY / 100;
  }
  return Math.max(0, Math.min(1, 1 - n / 100));
}

/** 解析 shapeSpec 中实际使用的纹理 URL */
export function resolveShapeTextureUrl(shapeSpec) {
  if (!shapeSpec) {
    return null;
  }
  if (shapeSpec.textureId === CUSTOM_TEXTURE_ID) {
    return typeof shapeSpec.textureUrl === "string" ? shapeSpec.textureUrl : null;
  }
  const preset = resolveBuiltinTextureUrl(shapeSpec.textureId);
  if (preset) {
    return preset;
  }
  return typeof shapeSpec.textureUrl === "string" ? shapeSpec.textureUrl : null;
}

/** 读取 shapeSpec 中纹理像素尺寸 */
function resolveTexturePixelSize(spec) {
  if (spec?.textureId && spec.textureId !== CUSTOM_TEXTURE_ID) {
    const meta = resolveBuiltinTextureMeta(spec.textureId);
    if (meta?.width && meta?.height) {
      return { width: meta.width, height: meta.height };
    }
  }
  const w = Number(spec?.textureWidth);
  const h = Number(spec?.textureHeight);
  if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
    return { width: Math.round(w), height: Math.round(h) };
  }
  return { width: 512, height: 512 };
}

/** 读取 shapeSpec 中图片像素尺寸 */
function resolveImagePixelSize(spec) {
  const w = Number(spec?.imageWidth);
  const h = Number(spec?.imageHeight);
  if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
    return { width: Math.round(w), height: Math.round(h) };
  }
  return { width: 512, height: 512 };
}

/** 取网格包围盒平均边长（mm），用于 UV 平铺换算 */
function getMeshTilingSpanMm(mesh) {
  if (!mesh) {
    return { uSpanMm: 1, vSpanMm: 1 };
  }
  if (typeof mesh.refreshBoundingInfo === "function") {
    mesh.refreshBoundingInfo();
  }
  const bi = mesh.getBoundingInfo?.();
  const ex = bi?.boundingBox?.extendSize;
  if (!ex) {
    return { uSpanMm: 1, vSpanMm: 1 };
  }
  const sx = Math.abs(mesh.scaling?.x ?? 1);
  const sy = Math.abs(mesh.scaling?.y ?? 1);
  const sz = Math.abs(mesh.scaling?.z ?? 1);
  const xMm = Math.max(0.01, ex.x * 2 * sx);
  const yMm = Math.max(0.01, ex.y * 2 * sy);
  const zMm = Math.max(0.01, ex.z * 2 * sz);
  const avgMm = (xMm + yMm + zMm) / 3;
  return { uSpanMm: avgMm, vSpanMm: avgMm };
}

/** 按「50px = 1mm」计算 u/v 缩放（0–1 UV，按包围盒尺寸平铺） */
function computeFillTextureScale(mesh, texWidthPx, texHeightPx) {
  const { uSpanMm, vSpanMm } = getMeshTilingSpanMm(mesh);
  return {
    uScale: Math.max(0.001, (uSpanMm * FILL_TEXTURE_PX_PER_MM) / Math.max(1, texWidthPx)),
    vScale: Math.max(0.001, (vSpanMm * FILL_TEXTURE_PX_PER_MM) / Math.max(1, texHeightPx))
  };
}

/** 平面 mm UV（自定义形状）：UV 即世界 mm，缩放不含包围盒倍率 */
function computeFillTextureScaleMm(texWidthPx, texHeightPx) {
  return {
    uScale: Math.max(0.001, FILL_TEXTURE_PX_PER_MM / Math.max(1, texWidthPx)),
    vScale: Math.max(0.001, FILL_TEXTURE_PX_PER_MM / Math.max(1, texHeightPx))
  };
}

/** URL 是否可能含 alpha 通道 */
function urlLikelyHasAlpha(url) {
  if (typeof url !== "string") {
    return false;
  }
  if (
    url.startsWith("data:image/png") ||
    url.startsWith("data:image/webp") ||
    url.startsWith("data:image/gif")
  ) {
    return true;
  }
  return /\.(png|webp|gif)(\?|#|$)/i.test(url);
}

/** 配置贴图 alpha 混合，避免透明像素显示为黑色 */
function applyDiffuseTextureAlphaSettings(mat, tex, { useTextureAlpha = false } = {}) {
  if (!mat || !tex || !useTextureAlpha) {
    return;
  }
  tex.hasAlpha = true;
  mat.useAlphaFromDiffuseTexture = true;
  mat.transparencyMode = StandardMaterial.MATERIAL_ALPHABLEND;
  mat.backFaceCulling = false;
}

/** 绑定 diffuse 贴图与基础颜色 */
function bindDiffuseTexture(mat, tex, { useTextureAlpha = false } = {}) {
  if (!mat || !tex) {
    return;
  }
  mat.diffuseTexture = tex;
  mat.diffuseColor = hexToColor3("#ffffff");
  applyDiffuseTextureAlphaSettings(mat, tex, { useTextureAlpha });
}

/** 在 canvas 上绘制线性渐变并生成 DynamicTexture */
function createLinearGradientTexture(scene, textureName, gradientSpec) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }

  const angleDeg = Number(gradientSpec?.angle) || 0;
  const angle = (angleDeg * Math.PI) / 180;
  const cx = size / 2;
  const cy = size / 2;
  const half = (size * Math.SQRT2) / 2;
  const x0 = cx - Math.cos(angle) * half;
  const y0 = cy - Math.sin(angle) * half;
  const x1 = cx + Math.cos(angle) * half;
  const y1 = cy + Math.sin(angle) * half;
  const grad = ctx.createLinearGradient(x0, y0, x1, y1);

  const stops = Array.isArray(gradientSpec?.stops) ? [...gradientSpec.stops] : [];
  stops.sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0));
  if (!stops.length) {
    stops.push(
      { position: 0, color: "#ffffff", opacity: 0 },
      { position: 100, color: "#93c5fd", opacity: 0 }
    );
  }

  for (const stop of stops) {
    const pos = Math.max(0, Math.min(1, (Number(stop.position) || 0) / 100));
    const c = hexToColor3(typeof stop.color === "string" ? stop.color : "#ffffff");
    const stopAlpha = 1 - (Number(stop.opacity) || 0) / 100;
    grad.addColorStop(
      pos,
      `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${Math.max(0, Math.min(1, stopAlpha))})`
    );
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new DynamicTexture(textureName, canvas, scene, false);
  tex.update();
  return tex;
}

/** 配置贴图平铺、寻址与方向（50px = 1mm） */
function configureSurfaceTexture(tex, spec, mesh, texWidthPx, texHeightPx, { tiled = true, uvSpace = "normalized" } = {}) {
  const angleRad = (normalizeFillAngle(spec?.fillAngle) * Math.PI) / 180;
  tex.wAng = angleRad;
  const scale =
    uvSpace === "mm"
      ? computeFillTextureScaleMm(texWidthPx, texHeightPx)
      : computeFillTextureScale(mesh, texWidthPx, texHeightPx);
  tex.uScale = scale.uScale;
  tex.vScale = scale.vScale;
  if (tiled) {
    tex.wrapU = Texture.WRAP_ADDRESSMODE;
    tex.wrapV = Texture.WRAP_ADDRESSMODE;
  } else {
    tex.wrapU = Texture.CLAMP_ADDRESSMODE;
    tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  }
}

/** 贴图加载完成后按实际像素尺寸刷新缩放 */
function bindSurfaceTextureScaling(tex, mesh, spec, pixelSize, tiled, uvSpace = "normalized") {
  const applyScale = () => {
    let widthPx = pixelSize.width;
    let heightPx = pixelSize.height;
    if (typeof tex.getSize === "function") {
      const size = tex.getSize();
      if (size?.width > 0) {
        widthPx = size.width;
      }
      if (size?.height > 0) {
        heightPx = size.height;
      }
    }
    configureSurfaceTexture(tex, spec, mesh, widthPx, heightPx, { tiled, uvSpace });
  };
  if (tex.isReady && tex.isReady()) {
    applyScale();
  } else if (tex.onLoadObservable) {
    tex.onLoadObservable.addOnce(applyScale);
  } else {
    applyScale();
  }
}

/** 创建可安全加载的贴图（加载失败时回退为 null） */
function createSurfaceTexture(scene, url, namePrefix, { expectAlpha = false } = {}) {
  if (!url) {
    return null;
  }
  const useAlpha = expectAlpha || urlLikelyHasAlpha(url);
  try {
    const tex = new Texture(
      url,
      scene,
      false,
      true,
      Texture.TRILINEAR_SAMPLINGMODE,
      undefined,
      (_message, _exception) => {
        if (tex && !tex.isDisposed?.()) {
          tex.dispose();
        }
      }
    );
    tex.name = `${namePrefix}-${Date.now()}`;
    if (useAlpha) {
      tex.hasAlpha = true;
    }
    return tex;
  } catch {
    return null;
  }
}

/** 解析网格 UV 空间（自定义形状为 mm 平面 UV） */
function resolveMeshFillUvSpace(mesh, shapeSpec) {
  if (
    shapeSpec?.kind === "customMultiFaceSolid" ||
    mesh?.metadata?.customSolidUvSpace === "mm"
  ) {
    return "mm";
  }
  return "normalized";
}

/** 根据 shapeSpec 为网格应用填充材质 */
export function applyShapeFillMaterial(mesh, scene, shapeSpec, options = {}) {
  if (!mesh || !scene) {
    return;
  }

  const spec = shapeSpec || {};
  const fillType = normalizeFillType(spec.fillType);
  const alpha = fillOpacityToAlpha(spec.fillOpacity);
  const colorHex =
    typeof spec.color === "string" && spec.color.startsWith("#") ? spec.color : DEFAULT_COLOR;
  const needsSurfaceUv =
    fillType === FILL_TYPE_TEXTURE || fillType === FILL_TYPE_IMAGE;

  if (needsSurfaceUv && spec.kind === "customMultiFaceSolid") {
    customSolidEnsurePlanarUVs(mesh, spec);
  }

  const uvSpace = resolveMeshFillUvSpace(mesh, spec);

  if (mesh.material && !mesh.material.metadata?.isSharedMaterial) {
    mesh.material.dispose();
  }

  const mat = new StandardMaterial(`shape-mat-${mesh.name}`, scene);

  if (fillType === FILL_TYPE_SOLID) {
    mat.diffuseColor = hexToColor3(colorHex);
    mat.alpha = alpha;
  } else if (fillType === FILL_TYPE_GRADIENT) {
    const gradient = spec.gradient || createDefaultGradientSpec();
    const tex = createLinearGradientTexture(scene, `grad-${mesh.name}-${Date.now()}`, gradient);
    if (tex) {
      tex.hasAlpha = true;
      bindDiffuseTexture(mat, tex, { useTextureAlpha: true });
    } else {
      mat.diffuseColor = hexToColor3(colorHex);
    }
    mat.alpha = alpha;
  } else if (fillType === FILL_TYPE_TEXTURE) {
    const url = resolveShapeTextureUrl(spec);
    const useTextureAlpha =
      spec.textureId === CUSTOM_TEXTURE_ID || urlLikelyHasAlpha(url);
    const tex = createSurfaceTexture(scene, url, `tex-${mesh.name}`, {
      expectAlpha: useTextureAlpha
    });
    if (tex) {
      bindSurfaceTextureScaling(
        tex,
        mesh,
        spec,
        resolveTexturePixelSize(spec),
        true,
        uvSpace
      );
      bindDiffuseTexture(mat, tex, { useTextureAlpha });
    } else {
      mat.diffuseColor = hexToColor3(colorHex);
    }
    mat.alpha = alpha;
  } else if (fillType === FILL_TYPE_IMAGE) {
    const url = typeof spec.imageUrl === "string" ? spec.imageUrl : null;
    const tex = createSurfaceTexture(scene, url, `img-${mesh.name}`, {
      expectAlpha: true
    });
    if (tex) {
      bindSurfaceTextureScaling(
        tex,
        mesh,
        spec,
        resolveImagePixelSize(spec),
        false,
        uvSpace
      );
      bindDiffuseTexture(mat, tex, { useTextureAlpha: true });
    } else {
      mat.diffuseColor = hexToColor3(colorHex);
    }
    mat.alpha = alpha;
  }

  if (options.doubleSided) {
    if (!mat.useAlphaFromDiffuseTexture) {
      mat.backFaceCulling = false;
    }
    mat.twoSidedLighting = true;
    // 多面体侧壁在定向光下 dot≈0 时避免纯黑（硬边法线 + 低环境光）
    if (mat.diffuseColor && !mat.useAlphaFromDiffuseTexture) {
      mat.ambientColor = mat.diffuseColor.scale(0.22);
    }
  }

  mesh.material = mat;
}

/** 从 shapeSpec 读取填充相关字段（供 UI 同步） */
export function readFillSettingsFromSpec(spec) {
  const s = spec || {};
  return {
    fillType: normalizeFillType(s.fillType),
    fillOpacity: Number.isFinite(Number(s.fillOpacity)) ? Number(s.fillOpacity) : DEFAULT_FILL_OPACITY,
    color: typeof s.color === "string" && s.color.startsWith("#") ? s.color : DEFAULT_COLOR,
    gradient: s.gradient ? JSON.parse(JSON.stringify(s.gradient)) : createDefaultGradientSpec(),
    textureId: typeof s.textureId === "string" ? s.textureId : BUILTIN_TEXTURES_FIRST_ID(),
    textureUrl: typeof s.textureUrl === "string" ? s.textureUrl : "",
    imageUrl: typeof s.imageUrl === "string" ? s.imageUrl : "",
    fillAngle: normalizeFillAngle(s.fillAngle ?? DEFAULT_FILL_ANGLE),
    textureWidth: Number.isFinite(Number(s.textureWidth)) ? Number(s.textureWidth) : 0,
    textureHeight: Number.isFinite(Number(s.textureHeight)) ? Number(s.textureHeight) : 0,
    imageWidth: Number.isFinite(Number(s.imageWidth)) ? Number(s.imageWidth) : 0,
    imageHeight: Number.isFinite(Number(s.imageHeight)) ? Number(s.imageHeight) : 0
  };
}

function BUILTIN_TEXTURES_FIRST_ID() {
  return "wood";
}

/** 将 UI 填充设置写回 shapeSpec */
export function writeFillSettingsToSpec(spec, settings) {
  const next = spec || {};
  next.fillType = normalizeFillType(settings.fillType);
  next.fillOpacity = Math.max(0, Math.min(100, Number(settings.fillOpacity) || 0));
  if (typeof settings.color === "string") {
    next.color = settings.color;
  }
  if (settings.gradient) {
    next.gradient = JSON.parse(JSON.stringify(settings.gradient));
  }
  if (settings.textureId !== undefined) {
    next.textureId = settings.textureId;
  }
  if (settings.textureUrl !== undefined) {
    next.textureUrl = settings.textureUrl;
  }
  if (settings.imageUrl !== undefined) {
    next.imageUrl = settings.imageUrl;
  }
  if (settings.fillAngle !== undefined) {
    next.fillAngle = normalizeFillAngle(settings.fillAngle);
  }
  if (settings.textureWidth !== undefined) {
    next.textureWidth = Math.max(0, Math.round(Number(settings.textureWidth) || 0));
  }
  if (settings.textureHeight !== undefined) {
    next.textureHeight = Math.max(0, Math.round(Number(settings.textureHeight) || 0));
  }
  if (settings.imageWidth !== undefined) {
    next.imageWidth = Math.max(0, Math.round(Number(settings.imageWidth) || 0));
  }
  if (settings.imageHeight !== undefined) {
    next.imageHeight = Math.max(0, Math.round(Number(settings.imageHeight) || 0));
  }
  return next;
}

export {
  FILL_TYPE_SOLID,
  FILL_TYPE_GRADIENT,
  FILL_TYPE_TEXTURE,
  FILL_TYPE_IMAGE
};
