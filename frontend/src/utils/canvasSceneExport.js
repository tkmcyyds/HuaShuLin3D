/**
 * 将当前 Babylon 场景按用户视角导出为图片
 * 路径: frontend/src/utils/canvasSceneExport.js
 * 导出时临时搭建 IBL + 后处理 + 三点布光 + 阴影，拍完完整还原
 */

import { Tools } from "@babylonjs/core/Misc/tools";
import { DirectionalLight, Vector3, Color3 } from "@babylonjs/core";
import { CubeTexture } from "@babylonjs/core/Materials/Textures/cubeTexture";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import {
  EXPORT_QUALITY_PRESETS,
  EXPORT_QUALITY_STANDARD,
  EXPORT_4K_LONG_EDGE,
  EXPORT_4K_MAX_PIXELS,
  EXPORT_ENV_URL,
  EXPORT_ENV_CDN_URL,
  EXPORT_LIGHT_KEY_INTENSITY,
  EXPORT_MAIN_LIGHT_INTENSITY,
  EXPORT_SHADOW_CONTACT_HARDENING,
  EXPORT_SHADOW_DARKNESS,
  EXPORT_SHADOW_BIAS,
  EXPORT_SHADOW_NORMAL_BIAS,
  EXPORT_IMAGE_TONE,
  EXPORT_ENV_INTENSITY_SCALE,
} from "../constants/exportRenderConstants.js";
import {
  isEditorOverlayMesh,
  isExportContentMesh,
} from "./playgroundMeshFilter.js";

const EXPORT_LOG_PREFIX = "[canvasSceneExport]";

/** 仅记录导出失败等关键错误 */
function exportLogError(message, detail) {
  if (detail !== undefined) {
    console.error(EXPORT_LOG_PREFIX, message, detail);
  } else {
    console.error(EXPORT_LOG_PREFIX, message);
  }
}

/** 记录可降级继续的异常（如截图 fallback、环境 CDN 回退） */
function exportLogWarn(message, detail) {
  if (detail !== undefined) {
    console.warn(EXPORT_LOG_PREFIX, message, detail);
  } else {
    console.warn(EXPORT_LOG_PREFIX, message);
  }
}

/** 地面材质是否仍可安全还原 */
function canRestoreGroundMaterial(mat, ground) {
  return (
    !!mat &&
    !!ground &&
    isSceneNodeAlive(ground) &&
    ground.material === mat
  );
}

/** 网格/纹理等节点是否仍有效（Material 无 isDisposed 方法） */
function isSceneNodeAlive(node) {
  if (!node) {
    return false;
  }
  if (typeof node.isDisposed === "function") {
    return !node.isDisposed();
  }
  return true;
}

/** 导出 IBL 缓存是否仍可用（CubeTexture 无 isDisposed 方法） */
function isExportEnvTextureUsable(texture) {
  if (!texture || !isSceneNodeAlive(texture)) {
    return false;
  }
  return typeof texture.isReady !== "function" || texture.isReady();
}

const EXPORT_GIZMO_ROOT_NAMES = [
  "translate-gizmo-root",
  "rotate-gizmo-root",
  "scale-gizmo-root",
  "mirror-gizmo-root",
  "light-gizmo-root",
];

/** 收集 Gizmo 根并临时 setEnabled(false) */
function suppressEditorGizmoRoots(scene) {
  const states = [];
  for (const name of EXPORT_GIZMO_ROOT_NAMES) {
    const mesh = scene.getMeshByName(name);
    if (!mesh || !isSceneNodeAlive(mesh)) {
      continue;
    }
    states.push({ mesh, prevEnabled: mesh.isEnabled() });
    mesh.setEnabled(false);
  }
  return states;
}

/** 还原 Gizmo 根 enabled 状态 */
function restoreEditorGizmoRoots(states) {
  if (!states?.length) {
    return;
  }
  for (const { mesh, prevEnabled } of states) {
    if (isSceneNodeAlive(mesh)) {
      mesh.setEnabled(prevEnabled);
    }
  }
}

/** 快照 scene.imageProcessingConfiguration（pipeline dispose 不会自动还原） */
function captureImageProcessingSnapshot(scene) {
  const ipc = scene?.imageProcessingConfiguration;
  if (!ipc) {
    return null;
  }
  return {
    isEnabled: ipc.isEnabled,
    exposure: ipc.exposure,
    contrast: ipc.contrast,
    toneMappingEnabled: ipc.toneMappingEnabled,
    toneMappingType: ipc.toneMappingType,
    applyByPostProcess: ipc.applyByPostProcess,
    vignetteEnabled: ipc.vignetteEnabled,
    colorCurvesEnabled: ipc.colorCurvesEnabled,
    colorGradingEnabled: ipc.colorGradingEnabled,
  };
}

/** 还原 imageProcessing 快照 */
function restoreImageProcessingSnapshot(scene, snapshot) {
  if (!snapshot) {
    return;
  }
  const ipc = scene?.imageProcessingConfiguration;
  if (!ipc) {
    return;
  }
  ipc.isEnabled = snapshot.isEnabled;
  ipc.exposure = snapshot.exposure;
  ipc.contrast = snapshot.contrast;
  ipc.toneMappingEnabled = snapshot.toneMappingEnabled;
  ipc.toneMappingType = snapshot.toneMappingType;
  ipc.applyByPostProcess = snapshot.applyByPostProcess;
  ipc.vignetteEnabled = snapshot.vignetteEnabled;
  ipc.colorCurvesEnabled = snapshot.colorCurvesEnabled;
  ipc.colorGradingEnabled = snapshot.colorGradingEnabled;
}

/** 强制材质重新编译，避免新形状沿用导出后处理状态 */
function refreshSceneMaterialsAfterExport(scene) {
  scene?.materials?.forEach((mat) => {
    if (mat && typeof mat.markDirty === "function") {
      mat.markDirty();
    }
  });
}

/** 将编辑态 imageProcessing 恢复为 playground 默认值 */
function resetEditorImageProcessing(scene) {
  const ipc = scene?.imageProcessingConfiguration;
  if (!ipc) {
    return;
  }
  ipc.isEnabled = false;
  ipc.toneMappingEnabled = false;
  ipc.exposure = 1;
  ipc.contrast = 1;
  ipc.applyByPostProcess = false;
  scene.environmentTexture = null;
  scene.environmentIntensity = 1;
  refreshSceneMaterialsAfterExport(scene);
}

/** 清理可能残留的导出 pipeline */
function disposeExistingExportPipeline(scene) {
  const manager = scene?.postProcessRenderPipelineManager;
  if (!manager) {
    return;
  }
  const existing = manager.supportedPipelines?.find((pipeline) => pipeline.name === "export-pipeline");
  if (existing && typeof existing.dispose === "function") {
    existing.dispose();
  }
}

/** 模块级 IBL 缓存，避免重复加载 */
let cachedExportEnvTexture = null;
/** @type {number | null} */
let cachedExportEnvSceneUid = null;
/** @type {Promise<import("@babylonjs/core").CubeTexture> | null} */
let exportEnvLoadPromise = null;

/**
 * 使导出渲染缓存失效（清屏 / 打开新文件时调用）
 * @param {import("@babylonjs/core").Scene | null | undefined} scene
 * @param {string} reason
 */
export function invalidateExportRenderCache(scene, reason = "manual") {
  cachedExportEnvTexture = null;
  cachedExportEnvSceneUid = null;
  exportEnvLoadPromise = null;
  disposeExistingExportPipeline(scene);
  resetEditorImageProcessing(scene);
}

/** 收集需临时隐藏的编辑辅助网格 */
function collectOverlayMeshes(scene) {
  return scene.meshes.filter(
    (mesh) => mesh && !mesh.isDisposed() && isEditorOverlayMesh(mesh)
  );
}

/** 收集用户形状网格（阴影投射 / 导出内容） */
function collectContentMeshes(scene) {
  return scene.meshes.filter(
    (mesh) => mesh && !mesh.isDisposed() && isExportContentMesh(mesh)
  );
}

/** 解析渲染质量档位（兼容 Step 4 传入的 options.quality 字符串） */
function resolveRenderQualityPreset(options = {}) {
  const candidate = options.renderQuality ?? options.quality;
  if (typeof candidate === "string") {
    return (
      EXPORT_QUALITY_PRESETS.find((preset) => preset.id === candidate) ??
      EXPORT_QUALITY_PRESETS[0]
    );
  }
  return EXPORT_QUALITY_PRESETS[0];
}

/** 图片编码质量（JPEG/WebP），与渲染档位无关 */
function resolveEncodeQuality(options = {}) {
  if (typeof options.encodeQuality === "number" && Number.isFinite(options.encodeQuality)) {
    return options.encodeQuality;
  }
  const q = options.quality;
  if (typeof q === "number" && Number.isFinite(q)) {
    return q;
  }
  return 0.92;
}

/**
 * 根据质量档位计算截图像素尺寸
 * - scale 档位：相对当前视口超采样
 * - outputLongEdge：超清(4K) / 8K 长边像素目标，保持视口宽高比
 */
function resolveCaptureDimensions(engine, preset, options = {}) {
  const baseWidth = options.width || engine.getRenderWidth();
  const baseHeight = options.height || engine.getRenderHeight();
  if (!baseWidth || !baseHeight) {
    throw new Error("无法读取画布尺寸");
  }

  if (preset?.outputLongEdge) {
    const longEdge = Math.max(baseWidth, baseHeight);
    const scale = preset.outputLongEdge / longEdge;
    let width = Math.max(1, Math.round(baseWidth * scale));
    let height = Math.max(1, Math.round(baseHeight * scale));
    const maxPixels = preset.maxPixelCount;
    if (maxPixels && width * height > maxPixels) {
      const shrink = Math.sqrt(maxPixels / (width * height));
      width = Math.max(1, Math.round(width * shrink));
      height = Math.max(1, Math.round(height * shrink));
    }
    return { width, height };
  }

  const scale = preset?.scale ?? 1;
  return {
    width: Math.max(1, Math.round(baseWidth * scale)),
    height: Math.max(1, Math.round(baseHeight * scale)),
  };
}

/** 解析 MSAA 采样数（受 GPU 上限约束） */
function resolveMsaaSamples(engine, preset) {
  const requested = preset?.msaaSamples ?? 1;
  const maxMsaa = engine?.getCaps?.()?.maxMSAASamples ?? 4;
  return Math.max(1, Math.min(requested, maxMsaa));
}

/**
 * 超清/8K 或超大像素时优先 RTT：HardwareScaling 易超出 GPU 有效 framebuffer，导致 PNG 全透明 / JPG 全黑
 */
function shouldPreferRenderTargetCapture(engine, preset, options = {}) {
  const { width, height } = resolveCaptureDimensions(engine, preset, options);
  const caps = engine?.getCaps?.() ?? {};
  const maxTex = caps.maxRenderTextureSize ?? caps.maxTextureSize ?? 8192;

  if (preset?.outputLongEdge && preset.outputLongEdge >= EXPORT_4K_LONG_EDGE) {
    return true;
  }
  if (width > maxTex || height > maxTex) {
    return true;
  }
  if (width * height > EXPORT_4K_MAX_PIXELS) {
    return true;
  }
  return false;
}

/** 抽样检测截图 dataUrl 是否近似空图（全透明或全黑） */
async function validateCaptureDataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== "string" || dataUrl.length < 200) {
    return false;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const sampleW = Math.min(img.width, 64);
      const sampleH = Math.min(img.height, 64);
      const canvas = document.createElement("canvas");
      canvas.width = sampleW;
      canvas.height = sampleH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(true);
        return;
      }
      ctx.drawImage(img, 0, 0, sampleW, sampleH);
      const pixels = ctx.getImageData(0, 0, sampleW, sampleH).data;
      let lit = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const a = pixels[i + 3];
        const r = pixels[i];
        const g = pixels[i + 1];
        const b = pixels[i + 2];
        if (a > 8 && (r > 8 || g > 8 || b > 8)) {
          lit += 1;
        }
      }
      resolve(lit > 0);
    };
    img.onerror = () => resolve(false);
    img.src = dataUrl;
  });
}

/** 等待 CubeTexture 加载完成 */
function waitForCubeTextureReady(texture, timeoutMs = 15000) {
  if (texture.isReady()) {
    return Promise.resolve(texture);
  }
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`环境贴图加载超时: ${texture.name || ""}`));
    }, timeoutMs);
    texture.onLoadObservable.addOnce(() => {
      window.clearTimeout(timer);
      resolve(texture);
    });
  });
}

/** 从指定 URL 创建并加载 IBL 环境贴图 */
async function createExportEnvTexture(scene, url, timeoutMs = 15000) {
  const env = CubeTexture.CreateFromPrefilteredData(url, scene);
  try {
    await waitForCubeTextureReady(env, timeoutMs);
    return env;
  } catch (err) {
    if (typeof env.dispose === "function") {
      env.dispose();
    }
    throw err;
  }
}

/** 加载导出 IBL 环境（本地优先，CDN 回退，模块级缓存） */
async function loadExportEnvironmentTexture(scene) {
  const sceneUid = scene?.uniqueId ?? null;
  if (
    isExportEnvTextureUsable(cachedExportEnvTexture) &&
    cachedExportEnvSceneUid === sceneUid
  ) {
    return cachedExportEnvTexture;
  }
  cachedExportEnvTexture = null;
  cachedExportEnvSceneUid = null;

  if (exportEnvLoadPromise) {
    return exportEnvLoadPromise;
  }

  exportEnvLoadPromise = (async () => {
    try {
      return await createExportEnvTexture(scene, EXPORT_ENV_URL, 8000);
    } catch (localErr) {
      exportLogWarn("env-local-fallback", { error: String(localErr) });
      return createExportEnvTexture(scene, EXPORT_ENV_CDN_URL, 20000);
    }
  })();

  try {
    cachedExportEnvTexture = await exportEnvLoadPromise;
    cachedExportEnvSceneUid = sceneUid;
    return cachedExportEnvTexture;
  } finally {
    exportEnvLoadPromise = null;
  }
}

/** 导出期间让用户形状可接收阴影；自定义多面体跳过（避免大平面自阴影痤疮噪点） */
function applyExportShadowReceivers(contentMeshes) {
  const patches = [];
  for (const mesh of contentMeshes) {
    if (!isSceneNodeAlive(mesh)) {
      continue;
    }
    const isCustomSolid = mesh.metadata?.shapeSpec?.kind === "customMultiFaceSolid";
    patches.push({
      mesh,
      prevReceiveShadows: mesh.receiveShadows,
      isCustomSolid,
    });
    mesh.receiveShadows = !isCustomSolid;
  }
  return patches;
}

/** 还原阴影接收状态 */
function restoreExportShadowReceivers(patches) {
  if (!patches?.length) {
    return;
  }
  for (const { mesh, prevReceiveShadows } of patches) {
    if (isSceneNodeAlive(mesh)) {
      mesh.receiveShadows = prevReceiveShadows;
    }
  }
}

/** 导出期间关闭选中/hover 高亮（overlay / 边线） */
function suppressSelectionVisuals(contentMeshes) {
  const patches = [];
  for (const mesh of contentMeshes) {
    if (!isSceneNodeAlive(mesh)) {
      continue;
    }
    const hadEdges =
      typeof mesh.edgesRenderer !== "undefined" && mesh.edgesRenderer !== null;
    patches.push({
      mesh,
      prevRenderOverlay: mesh.renderOverlay,
      prevOverlayColor: mesh.overlayColor?.clone?.() ?? null,
      prevOverlayAlpha: mesh.overlayAlpha,
      hadEdges,
      prevEdgesWidth: mesh.edgesWidth,
      prevEdgesColor: mesh.edgesColor?.clone?.() ?? null,
    });
    mesh.renderOverlay = false;
    mesh.overlayAlpha = 0;
    if (typeof mesh.disableEdgesRendering === "function") {
      mesh.disableEdgesRendering();
    }
  }
  return patches;
}

/** 还原选中/hover 高亮 */
function restoreSelectionVisuals(patches) {
  if (!patches?.length) {
    return;
  }
  for (const patch of patches) {
    const { mesh, hadEdges, prevEdgesWidth, prevEdgesColor } = patch;
    if (!isSceneNodeAlive(mesh)) {
      continue;
    }
    mesh.renderOverlay = patch.prevRenderOverlay;
    mesh.overlayAlpha = patch.prevOverlayAlpha;
    if (patch.prevOverlayColor && mesh.overlayColor) {
      mesh.overlayColor.copyFrom(patch.prevOverlayColor);
    }
    if (hadEdges && typeof mesh.enableEdgesRendering === "function") {
      mesh.enableEdgesRendering();
      if (typeof prevEdgesWidth === "number") {
        mesh.edgesWidth = prevEdgesWidth;
      }
      if (prevEdgesColor) {
        mesh.edgesColor = prevEdgesColor;
      }
    }
  }
}

/** 导出期间增强 StandardMaterial 高光（更立体，还原时恢复） */
function applyExportContentMaterialEnhancements(contentMeshes) {
  const patches = [];
  for (const mesh of contentMeshes) {
    if (!isSceneNodeAlive(mesh)) {
      continue;
    }
    const mat = mesh.material;
    if (!mat || !mat.diffuseColor) {
      continue;
    }
    patches.push({
      mat,
      prevSpecular: mat.specularColor?.clone?.() ?? null,
      prevSpecularPower: mat.specularPower,
      prevAmbient: mat.ambientColor?.clone?.() ?? null,
      prevEmissive: mat.emissiveColor?.clone?.() ?? null,
    });
    if (mat.specularColor) {
      mat.specularColor.set(0.14, 0.14, 0.16);
    }
    if (typeof mat.specularPower === "number") {
      mat.specularPower = 96;
    }
    const isCustomSolid = mesh.metadata?.shapeSpec?.kind === "customMultiFaceSolid";
    if (mat.ambientColor) {
      if (isCustomSolid && mat.diffuseColor) {
        const dc = mat.diffuseColor;
        // 面法线/硬边在定向光 + RTT 下 dot≈0，需较高 ambient + 微 emissive 防止 ACES 后纯黑
        mat.ambientColor.set(dc.r * 0.48, dc.g * 0.48, dc.b * 0.48);
        if (mat.emissiveColor) {
          mat.emissiveColor.set(dc.r * 0.12, dc.g * 0.12, dc.b * 0.12);
        }
      } else {
        mat.ambientColor.set(0, 0, 0);
      }
    }
  }
  return patches;
}

/** 还原形状材质增强 */
function restoreExportContentMaterialEnhancements(patches) {
  if (!patches?.length) {
    return;
  }
  for (const { mat, prevSpecular, prevSpecularPower, prevAmbient, prevEmissive } of patches) {
    if (!mat || !isSceneNodeAlive(mat)) {
      continue;
    }
    if (prevSpecular && mat.specularColor) {
      mat.specularColor.copyFrom(prevSpecular);
    }
    if (typeof prevSpecularPower === "number") {
      mat.specularPower = prevSpecularPower;
    }
    if (prevAmbient && mat.ambientColor) {
      mat.ambientColor.copyFrom(prevAmbient);
    }
    if (prevEmissive && mat.emissiveColor) {
      mat.emissiveColor.copyFrom(prevEmissive);
    }
  }
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

/** 轻量 ACES Filmic 近似，用于 RTT 后 2D 色调映射 */
function acesFilmicApprox(x) {
  const v = Math.max(0, x);
  const a = 2.51;
  const b = 0.03;
  const c = 2.43;
  const d = 0.59;
  const e = 0.14;
  return clamp01((v * (a * v + b)) / (v * (c * v + d) + e));
}

/**
 * RTT 截图后 2D 强化（曝光 / 对比 / 饱和 / 锐化）
 * DefaultRenderingPipeline 不进 RTT，在此补偿光效
 */
async function enhanceExportCaptureDataUrl(dataUrl, preset) {
  if (!dataUrl) {
    return dataUrl;
  }

  const img = new Image();
  await new Promise((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("导出图解码失败"));
    img.src = dataUrl;
  });

  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) {
    return dataUrl;
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return dataUrl;
  }
  ctx.drawImage(img, 0, 0);

  const exposure =
    (preset?.exposure ?? 1.15) * (EXPORT_IMAGE_TONE.exposureScale ?? 0.9);
  const contrast = preset?.imageContrast ?? EXPORT_IMAGE_TONE.contrast;
  const saturation = preset?.imageSaturation ?? EXPORT_IMAGE_TONE.saturation;
  const sharpenAmount = preset?.sharpenEdgeAmount ?? 0;
  const pixelCount = width * height;

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    let r = data[i] / 255;
    let g = data[i + 1] / 255;
    let b = data[i + 2] / 255;

    r *= exposure;
    g *= exposure;
    b *= exposure;

    r = acesFilmicApprox(r);
    g = acesFilmicApprox(g);
    b = acesFilmicApprox(b);

    r = (r - 0.5) * contrast + 0.5;
    g = (g - 0.5) * contrast + 0.5;
    b = (b - 0.5) * contrast + 0.5;

    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = lum + (r - lum) * saturation;
    g = lum + (g - lum) * saturation;
    b = lum + (b - lum) * saturation;

    data[i] = Math.round(clamp01(r) * 255);
    data[i + 1] = Math.round(clamp01(g) * 255);
    data[i + 2] = Math.round(clamp01(b) * 255);
  }
  ctx.putImageData(imageData, 0, 0);

  if (sharpenAmount > 0.01 && pixelCount <= EXPORT_IMAGE_TONE.sharpenMaxPixels) {
    ctx.globalAlpha = Math.min(0.45, sharpenAmount);
    ctx.globalCompositeOperation = "overlay";
    ctx.filter = `contrast(${100 + sharpenAmount * 35}%)`;
    ctx.drawImage(canvas, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.filter = "none";
  }

  return canvas.toDataURL("image/png");
}

/**
 * 导出前临时搭建渲染环境
 * @returns {Promise<object>} 还原所需的 setup 快照
 */
async function applyExportRenderSetup(scene, camera, options = {}) {
  const preset = resolveRenderQualityPreset(options);
  const ld = options.lightDirection || { x: 0, y: 1, z: 0 };
  // 编辑态 HemisphericLight.direction = 反射方向；DirectionalLight = 光线传播方向，需取反
  const hemisphericReflectionDir = new Vector3(ld.x, ld.y, ld.z);
  if (hemisphericReflectionDir.lengthSquared() < 1e-6) {
    hemisphericReflectionDir.set(0, 1, 0);
  } else {
    hemisphericReflectionDir.normalize();
  }
  const keyTravelDir = hemisphericReflectionDir.clone().scale(-1);
  const key = keyTravelDir.clone();
  if (key.lengthSquared() < 1e-6) {
    key.set(0, -1, 0);
  } else {
    key.normalize();
  }

  const overlays = collectOverlayMeshes(scene);
  const prevOverlayVisible = overlays.map((mesh) => mesh.isVisible);

  const grid = scene.getMeshByName("scene-grid") || scene.getMeshByName("scene-grid-xz");
  const axes = scene.getMeshByName("world-axes-xyz");
  const prevGridVisible = grid?.isVisible;
  const prevAxesVisible = axes?.isVisible;

  const mainLight = scene.getLightByName("main-light");
  const prevMainLightIntensity = mainLight?.intensity;
  const prevEnvironmentTexture = scene.environmentTexture;
  const prevEnvironmentIntensity = scene.environmentIntensity;
  const prevShadowsEnabled = scene.shadowsEnabled;
  const prevImageProcessing = captureImageProcessingSnapshot(scene);

  const showGround = options.showGround !== false;
  const ground = scene.getMeshByName("ground");
  /** @type {object | null} */
  let groundPatch = null;
  if (showGround && isSceneNodeAlive(ground) && ground.isEnabled()) {
    const groundMat = ground.material;
    if (groundMat) {
      groundPatch = {
        ground,
        mat: groundMat,
        prevReceiveShadows: ground.receiveShadows,
        prevDisableLighting: groundMat.disableLighting,
        prevEmissive: groundMat.emissiveColor?.clone?.() ?? null,
        prevSpecular: groundMat.specularColor?.clone?.() ?? null,
      };
    }
  }

  const setup = {
    preset,
    overlays,
    prevOverlayVisible,
    grid,
    prevGridVisible,
    axes,
    prevAxesVisible,
    mainLight,
    prevMainLightIntensity,
    prevEnvironmentTexture,
    prevEnvironmentIntensity,
    prevShadowsEnabled,
    prevImageProcessing,
    exportLights: null,
    shadowGenerator: null,
    shadowReceiverPatches: null,
    contentMaterialPatches: null,
    selectionVisualPatches: null,
    gizmoRootStates: null,
    groundPatch,
  };

  try {
    setup.gizmoRootStates = suppressEditorGizmoRoots(scene);

    overlays.forEach((mesh) => {
      mesh.isVisible = false;
    });

    if (options.hideGrid !== false && grid) {
      grid.isVisible = false;
    }
    if (options.hideAxes !== false && axes) {
      axes.isVisible = false;
    }
    if (options.hideGrid === false && grid) {
      grid.isVisible = true;
    }
    if (options.hideAxes === false && axes) {
      axes.isVisible = true;
    }

    if (mainLight) {
      mainLight.intensity = EXPORT_MAIN_LIGHT_INTENSITY;
    }

    const envTexture = await loadExportEnvironmentTexture(scene);
    scene.environmentTexture = envTexture;
    scene.environmentIntensity =
      preset.environmentIntensity * EXPORT_ENV_INTENSITY_SCALE;
    scene.shadowsEnabled = true;

    const keyLight = new DirectionalLight("export-key-light", key, scene);
    keyLight.intensity = EXPORT_LIGHT_KEY_INTENSITY;
    keyLight.diffuse = new Color3(1, 0.97, 0.9);
    keyLight.specular = new Color3(1, 0.98, 0.94);
    keyLight.shadowEnabled = true;
    keyLight.autoUpdateExtends = true;
    keyLight.autoCalcShadowZBounds = true;

    setup.exportLights = [keyLight];

    const shadowGenerator = new ShadowGenerator(preset.shadowMapSize, keyLight);
    const useHighResShadow = preset.shadowMapSize >= 4096;
    shadowGenerator.useBlurExponentialShadowMap = true;
    shadowGenerator.usePercentageCloserFiltering = true;
    shadowGenerator.blurKernel = useHighResShadow
      ? EXPORT_SHADOW_CONTACT_HARDENING.blurKernelHigh
      : EXPORT_SHADOW_CONTACT_HARDENING.blurKernelDefault;
    shadowGenerator.darkness = EXPORT_SHADOW_DARKNESS;
    shadowGenerator.bias = EXPORT_SHADOW_BIAS;
    shadowGenerator.normalBias = EXPORT_SHADOW_NORMAL_BIAS;
    shadowGenerator.transparencyShadow = true;
    if (EXPORT_SHADOW_CONTACT_HARDENING.enabled) {
      shadowGenerator.useContactHardeningShadow = true;
      shadowGenerator.contactHardeningLightSizeUVRatio =
        EXPORT_SHADOW_CONTACT_HARDENING.lightSizeUVRatio;
    }
    setup.shadowGenerator = shadowGenerator;

    const contentMeshes = collectContentMeshes(scene);
    setup.contentMaterialPatches = applyExportContentMaterialEnhancements(contentMeshes);
    setup.selectionVisualPatches = suppressSelectionVisuals(contentMeshes);
    setup.shadowReceiverPatches = applyExportShadowReceivers(contentMeshes);
    contentMeshes.forEach((mesh) => {
      shadowGenerator.addShadowCaster(mesh, true);
    });

    if (groundPatch) {
      const { ground: g, mat } = groundPatch;
      g.receiveShadows = true;
      mat.disableLighting = false;
      if (mat.emissiveColor) {
        mat.emissiveColor.set(0.82, 0.82, 0.82);
      }
      if (mat.specularColor) {
        mat.specularColor.set(0.08, 0.08, 0.08);
      }
    }

    // 阴影贴图与 IBL 需额外等待（保留编辑态 StandardMaterial，RTT 路径下 PBR 临时材质会全灰）
    await waitForExportRenderReady(scene);
    return setup;
  } catch (err) {
    exportLogError("setup-failed", { error: String(err) });
    restoreExportRenderSetup(scene, setup);
    throw err;
  }
}

/** 等待多帧，确保阴影贴图与材质着色器就绪 */
async function waitForExportRenderReady(scene) {
  for (let i = 0; i < 4; i++) {
    scene.render();
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
}

/** 导出后还原临时渲染环境 */
function restoreExportRenderSetup(scene, setup) {
  if (!setup || !scene) {
    return;
  }

  setup.overlays?.forEach((mesh, index) => {
    if (isSceneNodeAlive(mesh)) {
      mesh.isVisible = setup.prevOverlayVisible[index];
    }
  });

  if (setup.grid && isSceneNodeAlive(setup.grid)) {
    setup.grid.isVisible = setup.prevGridVisible;
  }
  if (setup.axes && isSceneNodeAlive(setup.axes)) {
    setup.axes.isVisible = setup.prevAxesVisible;
  }

  if (setup.mainLight && setup.prevMainLightIntensity != null) {
    setup.mainLight.intensity = setup.prevMainLightIntensity;
  }

  scene.environmentTexture = setup.prevEnvironmentTexture ?? null;
  if (setup.prevEnvironmentIntensity != null) {
    scene.environmentIntensity = setup.prevEnvironmentIntensity;
  } else {
    scene.environmentIntensity = 1;
  }
  if (setup.prevShadowsEnabled != null) {
    scene.shadowsEnabled = setup.prevShadowsEnabled;
  }

  setup.shadowGenerator?.dispose();
  setup.exportLights?.forEach((light) => {
    if (light && isSceneNodeAlive(light)) {
      light.dispose();
    }
  });

  restoreImageProcessingSnapshot(scene, setup.prevImageProcessing);
  restoreExportContentMaterialEnhancements(setup.contentMaterialPatches);
  restoreSelectionVisuals(setup.selectionVisualPatches);
  restoreExportShadowReceivers(setup.shadowReceiverPatches);
  restoreEditorGizmoRoots(setup.gizmoRootStates);
  refreshSceneMaterialsAfterExport(scene);

  if (setup.groundPatch) {
    const { ground: g, mat, prevReceiveShadows, prevDisableLighting, prevEmissive, prevSpecular } =
      setup.groundPatch;
    if (isSceneNodeAlive(g)) {
      g.receiveShadows = prevReceiveShadows;
    }
    if (canRestoreGroundMaterial(mat, g)) {
      mat.disableLighting = prevDisableLighting;
      if (prevEmissive && mat.emissiveColor) {
        mat.emissiveColor.copyFrom(prevEmissive);
      }
      if (prevSpecular && mat.specularColor) {
        mat.specularColor.copyFrom(prevSpecular);
      }
    }
  }

  setup.shadowGenerator = null;
  setup.shadowReceiverPatches = null;
  setup.contentMaterialPatches = null;
  setup.selectionVisualPatches = null;
  setup.gizmoRootStates = null;
  setup.groundPatch = null;
  setup.exportLights = null;
}

/** 目标格式的 MIME 类型 */
function resolveImageMime(format) {
  const f = (format || "png").toLowerCase();
  if (f === "jpg" || f === "jpeg") {
    return "image/jpeg";
  }
  if (f === "webp") {
    return "image/webp";
  }
  return "image/png";
}

/** 将截图 data URL 转为目标格式 Blob */
async function dataUrlToBlob(dataUrl, format, encodeQuality) {
  if (!dataUrl || typeof dataUrl !== "string") {
    throw new Error("截图数据无效");
  }

  const targetFormat = (format || "png").toLowerCase();
  const pngBlob = await fetch(dataUrl).then((response) => response.blob());
  if (!pngBlob || pngBlob.size === 0) {
    throw new Error("截图数据为空");
  }

  // PNG 直接使用截图二进制，避免 canvas 二次编码导致损坏
  if (targetFormat === "png") {
    if (pngBlob.type === "image/png") {
      return pngBlob;
    }
    return new Blob([await pngBlob.arrayBuffer()], { type: "image/png" });
  }

  const mime = resolveImageMime(targetFormat);
  const img = new Image();
  await new Promise((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("截图解码失败"));
    img.src = dataUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  if (!canvas.width || !canvas.height) {
    throw new Error("截图尺寸无效");
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("无法创建导出画布");
  }
  ctx.drawImage(img, 0, 0);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result && result.size > 0) {
          resolve(result);
        } else {
          reject(new Error("图片编码失败"));
        }
      },
      mime,
      encodeQuality
    );
  });
  return blob;
}

/**
 * 屏幕渲染 + HardwareScaling 截图（主路径，阴影与编辑预览一致）
 * 无 DefaultRenderingPipeline 时 canvas 拷贝可完整保留 ShadowGenerator 结果
 */
async function captureViaScreenRender(engine, scene, camera, preset, options = {}) {
  const { width: targetW, height: targetH } = resolveCaptureDimensions(
    engine,
    preset,
    options
  );
  const baseW = engine.getRenderWidth();
  const baseH = engine.getRenderHeight();
  const prevLevel = engine.getHardwareScalingLevel();
  const ratio = Math.max(targetW / baseW, targetH / baseH, 1);
  const newLevel = Math.max(0.05, prevLevel / ratio);

  engine.setHardwareScalingLevel(newLevel);

  const shadowMap = options.shadowGenerator?.getShadowMap?.();
  if (shadowMap && typeof shadowMap.render === "function") {
    shadowMap.render();
  }

  const frameCount = Math.max(4, (preset?.msaaSamples ?? 1) + 2);
  for (let i = 0; i < frameCount; i++) {
    scene.render();
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }

  const renderW = engine.getRenderWidth();
  const renderH = engine.getRenderHeight();

  try {
    return await Tools.CreateScreenshotAsync(
      engine,
      camera,
      { width: renderW, height: renderH },
      "image/png"
    );
  } finally {
    engine.setHardwareScalingLevel(prevLevel);
  }
}

/**
 * RTT 截图（超清/8K 主路径；屏幕路径空 buffer 时的 fallback）
 */
async function captureViaRenderTarget(engine, scene, camera, preset, options = {}) {
  const { width, height } = resolveCaptureDimensions(engine, preset, options);
  const msaaSamples = resolveMsaaSamples(engine, preset);

  // RTT 不走 DefaultRenderingPipeline；关闭 scene 级 imageProcessing 避免画面发灰
  const ipc = scene.imageProcessingConfiguration;
  const prevIpcEnabled = ipc?.isEnabled;
  if (ipc) {
    ipc.isEnabled = false;
  }

  scene.render();
  await new Promise((resolve) => requestAnimationFrame(resolve));
  scene.render();

  try {
    // 不覆盖 renderList：自定义列表会跳过阴影合成，导致形状之间无投影
    return await Tools.CreateScreenshotUsingRenderTargetAsync(
      engine,
      camera,
      { width, height },
      "image/png",
      msaaSamples,
      false,
      undefined,
      false,
      false,
      true
    );
  } finally {
    if (ipc && prevIpcEnabled !== undefined) {
      ipc.isEnabled = prevIpcEnabled;
    }
  }
}

/**
 * 渲染并截取场景截图
 * - 标清/高清：屏幕 + HardwareScaling（阴影与编辑预览一致）
 * - 超清/8K 或超大像素：RTT（避免空 backbuffer）
 * - 屏幕路径若读到空图则自动 fallback RTT
 */
async function captureSceneScreenshot(engine, scene, camera, options = {}) {
  const preset = options.preset ?? EXPORT_QUALITY_PRESETS[0];
  const { width, height } = resolveCaptureDimensions(engine, preset, options);
  const preferRenderTarget = shouldPreferRenderTargetCapture(engine, preset, options);

  if (preferRenderTarget) {
    return captureViaRenderTarget(engine, scene, camera, preset, options);
  }

  try {
    const dataUrl = await captureViaScreenRender(engine, scene, camera, preset, options);
    const valid = await validateCaptureDataUrl(dataUrl);
    if (!valid) {
      exportLogWarn("capture-screen-empty-fallback", { presetId: preset.id, width, height });
      return captureViaRenderTarget(engine, scene, camera, preset, options);
    }
    return dataUrl;
  } catch (screenErr) {
    exportLogWarn("capture-screen-fallback", { error: String(screenErr) });
    return captureViaRenderTarget(engine, scene, camera, preset, options);
  }
}

/**
 * 导出场景截图
 * @param {import("@babylonjs/core").Engine} engine
 * @param {import("@babylonjs/core").Scene} scene
 * @param {import("@babylonjs/core").Camera} camera
 * @param {{
 *   lightDirection?: { x: number, y: number, z: number },
 *   format?: string,
 *   quality?: string | number,
 *   renderQuality?: string,
 *   encodeQuality?: number,
 *   width?: number,
 *   height?: number,
 *   hideGrid?: boolean,
 *   hideAxes?: boolean,
 *   showGround?: boolean
 * }} options
 */
export async function exportSceneToImageBlob(engine, scene, camera, options = {}) {
  if (!engine || !scene || !camera) {
    throw new Error("场景未就绪，无法导出");
  }

  const format = (options.format || "png").toLowerCase();
  const encodeQuality = resolveEncodeQuality(options);

  let setup = null;
  try {
    setup = await applyExportRenderSetup(scene, camera, options);
    const rawDataUrl = await captureSceneScreenshot(engine, scene, camera, {
      width: options.width,
      height: options.height,
      preset: setup.preset,
      shadowGenerator: setup.shadowGenerator,
    });
    const dataUrl = await enhanceExportCaptureDataUrl(rawDataUrl, setup.preset);
    const blob = await dataUrlToBlob(dataUrl, format, encodeQuality);
    return blob;
  } catch (err) {
    exportLogError("export-failed", { error: String(err) });
    throw err;
  } finally {
    try {
      restoreExportRenderSetup(scene, setup);
    } catch (err) {
      exportLogError("restore-error", { error: String(err) });
    }
  }
}

/** 导出格式选项 */
export const EXPORT_IMAGE_FORMATS = [
  { id: "png", label: "PNG(.png)", ext: "png" },
  { id: "jpg", label: "JPG(.jpg)", ext: "jpg" },
  { id: "jpeg", label: "JPEG(.jpeg)", ext: "jpeg" },
  { id: "webp", label: "WebP(.webp)", ext: "webp" },
];

export function resolveExportExtension(formatId) {
  const fmt = EXPORT_IMAGE_FORMATS.find((f) => f.id === (formatId || "png").toLowerCase());
  return fmt?.ext || "png";
}

/** 建议的导出图片文件名 */
export function defaultExportImageFileName(baseName = "画布导出", formatId = "png") {
  const safe = String(baseName).replace(/[\\/:*?"<>|]/g, "_").trim() || "画布导出";
  return `${safe}.${resolveExportExtension(formatId)}`;
}

/** 构建 showSaveFilePicker 的 types 配置 */
export function buildImageSaveFilePickerTypes(formatId = "png") {
  const format = (formatId || "png").toLowerCase();
  const ext = resolveExportExtension(format);
  const mime = resolveImageMime(format);
  const descriptionMap = {
    png: "PNG 图片",
    jpg: "JPG 图片",
    jpeg: "JPEG 图片",
    webp: "WebP 图片",
  };
  return [
    {
      description: descriptionMap[format] || "图片",
      accept: { [mime]: [`.${ext}`] },
    },
  ];
}

/**
 * 弹出系统保存对话框选择图片路径（优先 File System Access API）
 * @returns {Promise<{ handle: FileSystemFileHandle | null, fileName: string } | null>}
 *   用户取消时返回 null
 */
export async function pickImageSaveDestination(suggestedName, formatId = "png") {
  if (typeof window.showSaveFilePicker === "function") {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName,
        types: buildImageSaveFilePickerTypes(formatId),
      });
      return { handle, fileName: handle.name || suggestedName };
    } catch (err) {
      if (err?.name === "AbortError") {
        return null;
      }
      exportLogWarn("save-picker-failed", { error: String(err) });
    }
  }
  return { handle: null, fileName: suggestedName };
}

/**
 * 将图片 Blob 写入 File System Access API 句柄
 * 使用 ArrayBuffer 写入，避免部分浏览器直接 write(Blob) 导致文件损坏
 */
export async function writeImageBlobToFileHandle(handle, blob) {
  if (!handle || !blob || blob.size === 0) {
    throw new Error("无法写入空的图片文件");
  }
  const writable = await handle.createWritable();
  try {
    await writable.write(await blob.arrayBuffer());
  } finally {
    await writable.close();
  }
}

// 供 UI 绑定
export {
  EXPORT_QUALITY_PRESETS,
  EXPORT_QUALITY_STANDARD,
  EXPORT_QUALITY_HIGH,
  EXPORT_QUALITY_ULTRA,
  EXPORT_QUALITY_8K,
} from "../constants/exportRenderConstants.js";
