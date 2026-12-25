/**
 * Playground 形状材质（实体 / 半透明预览）
 * 路径: frontend/src/utils/shapeMaterial.js
 */

import { StandardMaterial } from "@babylonjs/core";
import { hexToColor3 } from "./colorUtils.js";
import { applyShapeFillMaterial } from "./shapeFillMaterial.js";
import { FILL_TYPE_SOLID, DEFAULT_FILL_OPACITY } from "../constants/shapeFillTypes.js";

/** 为形状网格应用实体材质（兼容旧调用，等价于纯色填充） */
export function applySolidShapeMaterial(mesh, scene, colorHex, options = {}) {
  if (!mesh || !scene) {
    return;
  }
  const existingSpec = mesh.metadata?.shapeSpec;
  if (existingSpec && existingSpec.fillType && existingSpec.fillType !== FILL_TYPE_SOLID) {
    applyShapeFillMaterial(
      mesh,
      scene,
      { ...existingSpec, color: colorHex },
      options
    );
    return;
  }
  applyShapeFillMaterial(
    mesh,
    scene,
    {
      fillType: FILL_TYPE_SOLID,
      fillOpacity: existingSpec?.fillOpacity ?? DEFAULT_FILL_OPACITY,
      color: colorHex
    },
    options
  );
}

export { applyShapeFillMaterial };

/** 为放置预览等应用半透明材质 */
export function applyGhostShapeMaterial(mesh, scene, colorHex) {
  if (!mesh || !scene) {
    return;
  }
  const mat = new StandardMaterial(`shape-ghost-mat-${mesh.name}`, scene);
  mat.diffuseColor = hexToColor3(colorHex);
  mat.alpha = 0.42;
  mat.disableDepthWrite = true;
  mesh.material = mat;
}
