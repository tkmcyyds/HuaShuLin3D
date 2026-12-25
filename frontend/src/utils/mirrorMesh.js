/**
 * 镜像工具：以世界空间碰撞盒（AABB）中心为枢轴做反射
 * 路径: frontend/src/utils/mirrorMesh.js
 */

import { Vector3, Matrix, Quaternion } from "@babylonjs/core";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";

function isFiniteVector3(v) {
  return (
    v &&
    Number.isFinite(v.x) &&
    Number.isFinite(v.y) &&
    Number.isFinite(v.z)
  );
}

/** 由世界空间 min/max 计算 AABB 中心（兼容负缩放导致 min/max 互换） */
function centerFromWorldMinMax(min, max) {
  return new Vector3(
    (Math.min(min.x, max.x) + Math.max(min.x, max.x)) * 0.5,
    (Math.min(min.y, max.y) + Math.max(min.y, max.y)) * 0.5,
    (Math.min(min.z, max.z) + Math.max(min.z, max.z)) * 0.5
  );
}

/** 遍历顶点计算世界空间 AABB 中心（多面体 / 自定义形状等包围信息不准时的兜底） */
function getMeshAabbCenterFromVerticesWorld(mesh) {
  const positions = mesh.getVerticesData?.(VertexBuffer.PositionKind);
  if (!positions || positions.length < 3) {
    return null;
  }
  mesh.computeWorldMatrix(true);
  const wm = mesh.getWorldMatrix();
  const tmp = new Vector3();
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < positions.length; i += 3) {
    tmp.set(positions[i], positions[i + 1], positions[i + 2]);
    Vector3.TransformCoordinatesToRef(tmp, wm, tmp);
    minX = Math.min(minX, tmp.x);
    minY = Math.min(minY, tmp.y);
    minZ = Math.min(minZ, tmp.z);
    maxX = Math.max(maxX, tmp.x);
    maxY = Math.max(maxY, tmp.y);
    maxZ = Math.max(maxZ, tmp.z);
  }
  if (!Number.isFinite(minX)) {
    return null;
  }
  return centerFromWorldMinMax(
    new Vector3(minX, minY, minZ),
    new Vector3(maxX, maxY, maxZ)
  );
}

/**
 * 场景碰撞盒中心（世界 AABB 中心）
 * 优先 minimumWorld/maximumWorld；对自定义体 / 多面体等始终用顶点兜底校验
 */
export function getMeshAabbCenterWorld(mesh) {
  if (!mesh || mesh.isDisposed?.()) {
    return null;
  }
  if (typeof mesh.refreshBoundingInfo === "function") {
    mesh.refreshBoundingInfo(true);
  }
  mesh.computeWorldMatrix(true);

  const fromVerts = getMeshAabbCenterFromVerticesWorld(mesh);
  if (fromVerts && isFiniteVector3(fromVerts)) {
    return fromVerts;
  }

  const bb = mesh.getBoundingInfo?.()?.boundingBox;
  if (bb?.minimumWorld && bb?.maximumWorld) {
    const fromBounds = centerFromWorldMinMax(bb.minimumWorld, bb.maximumWorld);
    if (isFiniteVector3(fromBounds)) {
      return fromBounds;
    }
  }

  const abs = mesh.getAbsolutePosition?.();
  return abs && isFiniteVector3(abs) ? abs.clone() : null;
}

function applyWorldDeltaToMeshPosition(mesh, deltaWorld) {
  if (!deltaWorld || (deltaWorld.lengthSquared() < 1e-12)) {
    return;
  }
  const parent = mesh.parent;
  if (parent && typeof parent.getWorldMatrix === "function") {
    parent.computeWorldMatrix(true);
    const inv = parent.getWorldMatrix().clone();
    inv.invert();
    const localDelta = Vector3.TransformCoordinates(deltaWorld, inv);
    mesh.position.addInPlace(localDelta);
  } else {
    mesh.position.addInPlace(deltaWorld);
  }
}

function applyWorldMatrixToMesh(mesh, worldMatrix) {
  const scale = new Vector3();
  const rotation = new Quaternion();
  const position = new Vector3();
  const parent = mesh.parent;
  if (parent && typeof parent.getWorldMatrix === "function") {
    parent.computeWorldMatrix(true);
    const parentInv = parent.getWorldMatrix().clone();
    parentInv.invert();
    worldMatrix.multiply(parentInv).decompose(scale, rotation, position);
  } else {
    worldMatrix.decompose(scale, rotation, position);
  }
  mesh.scaling.copyFrom(scale);
  if (!mesh.rotationQuaternion) {
    mesh.rotationQuaternion = Quaternion.Identity();
  }
  mesh.rotationQuaternion.copyFrom(rotation);
  mesh.position.copyFrom(position);
}

/**
 * 以碰撞盒中心为枢轴，沿世界坐标平面镜像（xoy→Z, xoz→Y, yoz→X）
 * 镜像后校正位置，保证枢轴点在世界空间中不动，避免反复镜像漂移
 * @param {import("@babylonjs/core").Mesh} mesh
 * @param {"xoy"|"xoz"|"yoz"} plane
 */
export function mirrorMeshAcrossPlane(mesh, plane) {
  if (!mesh || mesh.isDisposed?.() || !plane) {
    return;
  }
  const pivotBefore = getMeshAabbCenterWorld(mesh);
  if (!pivotBefore) {
    return;
  }

  let axisReflect = null;
  if (plane === "xoy") {
    axisReflect = Matrix.Scaling(1, 1, -1);
  } else if (plane === "xoz") {
    axisReflect = Matrix.Scaling(1, -1, 1);
  } else if (plane === "yoz") {
    axisReflect = Matrix.Scaling(-1, 1, 1);
  }
  if (!axisReflect) {
    return;
  }

  const tNeg = Matrix.Translation(-pivotBefore.x, -pivotBefore.y, -pivotBefore.z);
  const tPos = Matrix.Translation(pivotBefore.x, pivotBefore.y, pivotBefore.z);
  const mirrorAtPivot = tPos.multiply(axisReflect).multiply(tNeg);

  mesh.computeWorldMatrix(true);
  const worldAfter = mirrorAtPivot.multiply(mesh.getWorldMatrix());
  applyWorldMatrixToMesh(mesh, worldAfter);

  mesh.computeWorldMatrix(true);
  const pivotAfter = getMeshAabbCenterWorld(mesh);
  if (pivotAfter && isFiniteVector3(pivotAfter)) {
    const correction = pivotBefore.subtract(pivotAfter);
    applyWorldDeltaToMeshPosition(mesh, correction);
    mesh.computeWorldMatrix(true);
  }
}
