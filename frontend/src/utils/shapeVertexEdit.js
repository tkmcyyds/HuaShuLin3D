/**
 * 平移工具：形状几何端点读写与网格重建
 * 路径: frontend/src/utils/shapeVertexEdit.js
 */

import { Vector3 } from "@babylonjs/core";
import { CreateLineSystem } from "@babylonjs/core/Meshes/Builders/linesBuilder";
import { customSolidBuildMultiFaceMesh } from "./customSolidMesh.js";
import { CUSTOM_SOLID_COPLANAR_TOLERANCE } from "../constants/playgroundConstants.js";

/** 是否可在平移工具中编辑几何端点（自定义闭合体 / 线框） */
export function shapeHasEditableVertices(spec) {
  if (!spec || typeof spec.kind !== "string") {
    return false;
  }
  if (spec.kind === "customMultiFaceSolid") {
    return Array.isArray(spec.points) && spec.points.length >= 3;
  }
  if (spec.kind === "customPolyline") {
    return Array.isArray(spec.points) && spec.points.length >= 2;
  }
  return false;
}

function pointToVector3(p) {
  if (p instanceof Vector3) {
    return p.clone();
  }
  return new Vector3(Number(p.x) || 0, Number(p.y) || 0, Number(p.z) || 0);
}

/** 从 shapeSpec 读取局部空间顶点（形状形成端点） */
export function getShapeLocalVertices(spec) {
  if (!spec || !Array.isArray(spec.points) || !spec.points.length) {
    return [];
  }
  return spec.points.map(pointToVector3);
}

/** 将局部顶点写回 shapeSpec.points */
export function writeShapeLocalVerticesToSpec(spec, localVerts) {
  if (!spec || !Array.isArray(localVerts)) {
    return;
  }
  spec.points = localVerts.map((v) => ({
    x: v.x,
    y: v.y,
    z: v.z
  }));
}

function buildCustomPolylineMesh(scene, name, localVerts, oldMesh) {
  const verts = localVerts.map((v) => v.clone());
  const lines = [];
  for (let i = 0; i < verts.length; i++) {
    lines.push([verts[i], verts[(i + 1) % verts.length].clone()]);
  }
  const mesh = CreateLineSystem(name, { lines, useVertexAlpha: true }, scene);
  if (oldMesh?.color) {
    mesh.color = oldMesh.color.clone();
  }
  mesh.alpha = oldMesh?.alpha ?? 0.95;
  return mesh;
}

/**
 * 按新顶点重建网格，保留变换与 metadata；成功后 dispose 原网格
 * @returns {{ mesh: import("@babylonjs/core").Mesh, doubleSided: boolean } | null}
 */
export function rebuildShapeMeshFromLocalVertices(scene, oldMesh, localVerts, options = {}) {
  if (!scene || !oldMesh || oldMesh.isDisposed() || !localVerts?.length) {
    return null;
  }

  const meta = oldMesh.metadata || {};
  const spec = meta.shapeSpec ? { ...meta.shapeSpec } : {};
  const kind = spec.kind;
  writeShapeLocalVerticesToSpec(spec, localVerts);

  const name = oldMesh.name;
  const verts = localVerts.map((v) => v.clone());
  let newMesh = null;
  let doubleSided = !!options.doubleSided;

  if (kind === "customMultiFaceSolid") {
    const tol = Number(spec.coplanarTolerance) || CUSTOM_SOLID_COPLANAR_TOLERANCE;
    newMesh = customSolidBuildMultiFaceMesh(scene, name, verts, tol);
    doubleSided = true;
  } else if (kind === "customPolyline") {
    newMesh = buildCustomPolylineMesh(scene, name, verts, oldMesh);
  } else {
    return null;
  }

  if (!newMesh) {
    return null;
  }

  newMesh.position.copyFrom(oldMesh.position);

  if (oldMesh.rotationQuaternion) {
    newMesh.rotationQuaternion = oldMesh.rotationQuaternion.clone();
  } else {
    newMesh.rotationQuaternion = null;
    newMesh.rotation.copyFrom(oldMesh.rotation);
  }
  newMesh.scaling.copyFrom(oldMesh.scaling);
  newMesh.isPickable = oldMesh.isPickable;
  newMesh.isVisible = oldMesh.isVisible;
  newMesh.visibility = oldMesh.visibility;

  if (options.visibilityGhost) {
    newMesh.isVisible = true;
    newMesh.visibility =
      options.visibilityAlpha != null ? options.visibilityAlpha : oldMesh.visibility;
  }

  newMesh.metadata = {
    ...meta,
    shapeSpec: spec
  };

  oldMesh.dispose();

  return { mesh: newMesh, doubleSided };
}
