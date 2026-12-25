/**
 * 简单形状约束：等宽、对齐、等距
 * 路径: frontend/src/utils/shapeConstraints.js
 */

import { Vector3 } from "@babylonjs/core";
import { getMeshWorldBounds, computeAlignDeltas, computeDistributeDeltas } from "./shapeArrayAlign.js";

export const CONSTRAINT_TYPES = [
  { id: "equal-width", label: "等宽（X 轴尺寸）" },
  { id: "equal-height", label: "等高（Y 轴尺寸）" },
  { id: "equal-depth", label: "等深（Z 轴尺寸）" },
  { id: "align-x", label: "X 轴对齐" },
  { id: "align-y", label: "Y 轴对齐" },
  { id: "align-z", label: "Z 轴对齐" },
  { id: "distribute-x", label: "X 轴等距分布" },
  { id: "distribute-z", label: "Z 轴等距分布" }
];

/** 在 metadata 上记录约束 */
export function addConstraintToMeshes(meshes, constraintType) {
  for (const mesh of meshes) {
    if (!mesh?.metadata) {
      continue;
    }
    if (!Array.isArray(mesh.metadata.constraints)) {
      mesh.metadata.constraints = [];
    }
    mesh.metadata.constraints.push({
      type: constraintType,
      targetNames: meshes.map((m) => m.name),
      createdAt: new Date().toISOString()
    });
  }
}

/** 应用等尺寸约束：将后续形状缩放至与第一个相同 */
export function applyEqualSizeConstraint(meshes, axisIndex) {
  if (!meshes?.length) {
    return new Map();
  }
  const ref = getMeshWorldBounds(meshes[0]);
  const refSize = [ref.size.x, ref.size.y, ref.size.z][axisIndex];
  if (refSize < 1e-6) {
    return new Map();
  }
  const deltas = new Map();
  for (let i = 1; i < meshes.length; i += 1) {
    const mesh = meshes[i];
    const b = getMeshWorldBounds(mesh);
    const cur = [b.size.x, b.size.y, b.size.z][axisIndex];
    if (cur < 1e-6) {
      continue;
    }
    const scaleFactor = refSize / cur;
    const axis = ["x", "y", "z"][axisIndex];
    const s = mesh.scaling[axis] * scaleFactor;
    deltas.set(mesh.name, { scaleAxis: axis, newScale: s });
  }
  return deltas;
}

/** 应用约束类型 */
export function applyConstraint(meshes, constraintType) {
  if (constraintType === "equal-width") {
    return { scales: applyEqualSizeConstraint(meshes, 0) };
  }
  if (constraintType === "equal-height") {
    return { scales: applyEqualSizeConstraint(meshes, 1) };
  }
  if (constraintType === "equal-depth") {
    return { scales: applyEqualSizeConstraint(meshes, 2) };
  }
  if (constraintType === "align-x") {
    return { positions: computeAlignDeltas(meshes, "center-x") };
  }
  if (constraintType === "align-y") {
    return { positions: computeAlignDeltas(meshes, "center-y") };
  }
  if (constraintType === "align-z") {
    return { positions: computeAlignDeltas(meshes, "center-z") };
  }
  if (constraintType === "distribute-x") {
    return { positions: computeDistributeDeltas(meshes, "x") };
  }
  if (constraintType === "distribute-z") {
    return { positions: computeDistributeDeltas(meshes, "z") };
  }
  return {};
}

/** 对 mesh 应用位置增量 */
export function applyPositionDelta(mesh, delta) {
  if (!mesh || !delta) {
    return;
  }
  mesh.position.addInPlace(delta);
}

/** 对 mesh 应用单轴缩放 */
export function applyScaleOnAxis(mesh, axis, newScale) {
  if (!mesh || !axis) {
    return;
  }
  mesh.scaling[axis] = Math.max(0.01, newScale);
}
