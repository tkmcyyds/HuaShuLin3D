/**
 * 导出专用 PBR 材质（仅导出期间生效，编辑态仍用 StandardMaterial）
 * 路径: frontend/src/utils/exportPbrMaterial.js
 */

import { PBRMetallicRoughnessMaterial, Color3 } from "@babylonjs/core";
import {
  FILL_TYPE_SOLID,
  FILL_TYPE_GRADIENT,
  FILL_TYPE_TEXTURE,
  FILL_TYPE_IMAGE,
  normalizeFillType,
} from "../constants/shapeFillTypes.js";
import {
  EXPORT_PBR_DEFAULT,
  EXPORT_PBR_TEXTURE_ROUGHNESS,
  EXPORT_GROUND_PBR,
} from "../constants/exportRenderConstants.js";
import { hexToColor3 } from "./colorUtils.js";

/** 网格/材质节点是否仍有效 */
function isSceneNodeAlive(node) {
  if (!node) {
    return false;
  }
  if (typeof node.isDisposed === "function") {
    return !node.isDisposed();
  }
  return true;
}

/** 根据 shapeSpec 解析 PBR metallic / roughness */
function resolvePbrParams(shapeSpec) {
  const fillType = normalizeFillType(shapeSpec?.fillType ?? FILL_TYPE_SOLID);

  if (fillType === FILL_TYPE_TEXTURE) {
    const textureId = shapeSpec?.textureId;
    const roughness =
      EXPORT_PBR_TEXTURE_ROUGHNESS[textureId] ??
      EXPORT_PBR_TEXTURE_ROUGHNESS.default;
    const metallic = textureId === "metal" ? 0.85 : 0;
    return { metallic, roughness };
  }
  if (fillType === FILL_TYPE_GRADIENT) {
    return { ...EXPORT_PBR_DEFAULT.gradient };
  }
  if (fillType === FILL_TYPE_IMAGE) {
    return { ...EXPORT_PBR_DEFAULT.image };
  }
  return { ...EXPORT_PBR_DEFAULT.solid };
}

/** 从 shapeSpec / StandardMaterial 解析 albedo 颜色 */
function resolveAlbedoColor(sourceMat, shapeSpec) {
  const hex = shapeSpec?.color;
  if (typeof hex === "string" && hex.startsWith("#")) {
    return hexToColor3(hex);
  }
  if (sourceMat?.diffuseColor) {
    return sourceMat.diffuseColor.clone();
  }
  return new Color3(0.5, 0.5, 0.5);
}

/** 配置 PBR 透明度 */
function configurePbrAlpha(pbrMat, alpha) {
  const a = typeof alpha === "number" ? alpha : 1;
  pbrMat.alpha = a;
  if (a < 0.999) {
    pbrMat.transparencyMode =
      PBRMetallicRoughnessMaterial.PBRMATERIAL_ALPHABLEND;
  }
}

/**
 * 从 StandardMaterial + shapeSpec 构建导出用 PBR 材质
 * @param {import("@babylonjs/core").AbstractMesh} mesh
 * @param {import("@babylonjs/core").Scene} scene
 * @param {import("@babylonjs/core").Material} sourceMat
 * @param {object} [shapeSpec]
 */
export function buildExportPbrMaterial(mesh, scene, sourceMat, shapeSpec) {
  if (!mesh || !scene || !sourceMat) {
    return null;
  }

  const { metallic, roughness } = resolvePbrParams(shapeSpec);
  const pbr = new PBRMetallicRoughnessMaterial(
    `export-pbr-${mesh.name || mesh.uniqueId}`,
    scene
  );

  if (sourceMat.diffuseTexture) {
    // 复用编辑态纹理，勿修改 gammaSpace（会影响还原后的 StandardMaterial）
    pbr.albedoTexture = sourceMat.diffuseTexture;
    pbr.albedoColor = new Color3(1, 1, 1);
  } else {
    pbr.albedoColor = resolveAlbedoColor(sourceMat, shapeSpec);
  }

  pbr.metallic = metallic;
  pbr.roughness = roughness;
  configurePbrAlpha(pbr, sourceMat.alpha ?? 1);
  pbr.backFaceCulling = sourceMat.backFaceCulling ?? true;
  if (sourceMat.twoSidedLighting) {
    pbr.twoSidedLighting = true;
  }

  return pbr;
}

/**
 * 导出期间将内容网格临时替换为 PBR 材质
 * @param {import("@babylonjs/core").AbstractMesh[]} contentMeshes
 * @param {import("@babylonjs/core").Scene} scene
 * @returns {Array<{ mesh, originalMat, exportMat }>}
 */
export function applyExportPbrMaterials(contentMeshes, scene) {
  const patches = [];
  for (const mesh of contentMeshes) {
    if (!isSceneNodeAlive(mesh)) {
      continue;
    }
    const originalMat = mesh.material;
    if (!originalMat) {
      continue;
    }
    const shapeSpec = mesh.metadata?.shapeSpec;
    const exportMat = buildExportPbrMaterial(mesh, scene, originalMat, shapeSpec);
    if (!exportMat) {
      continue;
    }
    mesh.material = exportMat;
    patches.push({ mesh, originalMat, exportMat });
  }
  return patches;
}

/** 还原导出 PBR 材质补丁 */
export function restoreExportPbrMaterials(patches) {
  if (!patches?.length) {
    return;
  }
  for (const { mesh, originalMat, exportMat } of patches) {
    if (isSceneNodeAlive(mesh)) {
      mesh.material = originalMat;
    }
    if (exportMat && typeof exportMat.dispose === "function") {
      exportMat.dispose();
    }
  }
}

/**
 * 导出期间将地面临时替换为 PBR 白底（可接收阴影）
 * @param {import("@babylonjs/core").AbstractMesh | null | undefined} ground
 * @param {import("@babylonjs/core").Scene} scene
 */
export function applyExportGroundPbr(ground, scene) {
  if (!ground || !isSceneNodeAlive(ground)) {
    return null;
  }

  const prevMaterial = ground.material;
  const prevReceiveShadows = ground.receiveShadows;
  const exportMat = new PBRMetallicRoughnessMaterial("export-ground-pbr", scene);
  exportMat.albedoColor = new Color3(
    EXPORT_GROUND_PBR.albedo,
    EXPORT_GROUND_PBR.albedo,
    EXPORT_GROUND_PBR.albedo
  );
  exportMat.metallic = EXPORT_GROUND_PBR.metallic;
  exportMat.roughness = EXPORT_GROUND_PBR.roughness;

  ground.material = exportMat;
  ground.receiveShadows = true;

  return { ground, prevMaterial, prevReceiveShadows, exportMat };
}

/** 还原地面 PBR 补丁 */
export function restoreExportGroundPbr(groundPatch) {
  if (!groundPatch) {
    return;
  }
  const { ground, prevMaterial, prevReceiveShadows, exportMat } = groundPatch;
  if (isSceneNodeAlive(ground)) {
    ground.material = prevMaterial;
    ground.receiveShadows = prevReceiveShadows;
  }
  exportMat?.dispose?.();
}
