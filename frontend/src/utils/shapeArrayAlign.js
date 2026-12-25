/**
 * 形状阵列与对齐工具
 * 路径: frontend/src/utils/shapeArrayAlign.js
 */

import { Vector3 } from "@babylonjs/core";

/** 获取网格世界包围盒 */
export function getMeshWorldBounds(mesh) {
  mesh.computeWorldMatrix(true);
  const bi = mesh.getBoundingInfo();
  if (!bi) {
    const p = mesh.getAbsolutePosition();
    return { min: p.clone(), max: p.clone(), center: p.clone(), size: Vector3.Zero() };
  }
  const min = bi.boundingBox.minimumWorld.clone();
  const max = bi.boundingBox.maximumWorld.clone();
  const center = min.add(max).scale(0.5);
  const size = max.subtract(min);
  return { min, max, center, size };
}

/** 线性阵列偏移列表 */
export function computeLinearArrayOffsets(count, spacing, axis = "x") {
  const n = Math.max(1, Math.floor(Number(count) || 1));
  const step = Number(spacing) || 1;
  const offsets = [];
  for (let i = 0; i < n; i += 1) {
    const o = { x: 0, y: 0, z: 0 };
    o[axis] = i * step;
    offsets.push(o);
  }
  return offsets;
}

/**
 * 环形阵列角度列表：份数含原形状，均匀分为 count 份后全部重新生成并移除原形状
 * 角度为 0, total/count, 2*total/count, …, (count-1)*total/count
 */
export function computeRadialArrayTransforms(count, totalAngleDeg) {
  const n = Math.max(2, Math.floor(Number(count) || 2));
  const totalRad = ((Number(totalAngleDeg) || 360) * Math.PI) / 180;
  const transforms = [];
  for (let i = 0; i < n; i += 1) {
    transforms.push({ angleRad: (totalRad * i) / n, index: i });
  }
  return transforms;
}

/** 由两个端点构建自定义旋转轴 */
export function buildCustomAxisFromPoints(pointA, pointB) {
  const dir = pointB.subtract(pointA);
  const len = dir.length();
  if (len < 1e-8) {
    return null;
  }
  return {
    origin: pointA.clone(),
    unit: dir.scale(1 / len)
  };
}

/** 自定义旋转轴：将世界坐标点投影到轴线上 */
export function getCustomAxisLinePivot(worldPos, axisOrigin, axisUnit) {
  const rel = worldPos.subtract(axisOrigin);
  const t = Vector3.Dot(rel, axisUnit);
  return axisOrigin.add(axisUnit.scale(t));
}

/** 世界坐标轴单位向量 */
export function getWorldAxisUnitVector(axis) {
  if (axis === "x") {
    return new Vector3(1, 0, 0);
  }
  if (axis === "z") {
    return new Vector3(0, 0, 1);
  }
  return new Vector3(0, 1, 0);
}

/**
 * 环形阵列枢轴：世界坐标轴线上过原点的点（保留沿该轴的分量）
 * 例如绕 Y 轴时枢轴为 (0, y, 0)，副本在 XZ 平面绕该点公转
 */
export function getAxisLinePivot(worldPos, axis) {
  const p = worldPos.clone();
  if (axis === "x") {
    p.y = 0;
    p.z = 0;
  } else if (axis === "y") {
    p.x = 0;
    p.z = 0;
  } else {
    p.x = 0;
    p.y = 0;
  }
  return p;
}

/**
 * 将网格绕世界轴旋转（同时更新位置与朝向）
 * @param {import("@babylonjs/core").Mesh} mesh
 * @param {Vector3} pivot 世界坐标枢轴点
 * @param {Vector3} axisUnit 世界坐标单位轴
 * @param {number} angleRad
 */
export function rotateMeshAroundWorldAxis(mesh, pivot, axisUnit, angleRad) {
  if (!mesh || !Number.isFinite(angleRad) || Math.abs(angleRad) < 1e-12) {
    return;
  }
  mesh.rotateAround(pivot, axisUnit, angleRad);
}

/** 对齐模式（正负方向按世界坐标轴，非相对左右/前后） */
export const ALIGN_MODES = [
  { id: "right", label: "X 正方向", axis: "x", edge: "max" },
  { id: "left", label: "X 负方向", axis: "x", edge: "min" },
  { id: "center-x", label: "X 中心", axis: "x", edge: "center" },
  { id: "top", label: "Y 正方向", axis: "y", edge: "max" },
  { id: "bottom", label: "Y 负方向", axis: "y", edge: "min" },
  { id: "center-y", label: "Y 中心", axis: "y", edge: "center" },
  { id: "back", label: "Z 正方向", axis: "z", edge: "max" },
  { id: "front", label: "Z 负方向", axis: "z", edge: "min" },
  { id: "center-z", label: "Z 中心", axis: "z", edge: "center" }
];

/** 计算对齐目标值 */
function edgeValue(bounds, axis, edge) {
  if (edge === "min") {
    return bounds.min[axis];
  }
  if (edge === "max") {
    return bounds.max[axis];
  }
  return bounds.center[axis];
}

/**
 * 计算对齐位移（相对世界坐标）
 * @returns {Map<string, Vector3>} meshName -> delta
 */
export function computeAlignDeltas(meshes, modeId) {
  const mode = ALIGN_MODES.find((m) => m.id === modeId);
  const deltas = new Map();
  if (!mode || !meshes?.length) {
    return deltas;
  }
  const boundsList = meshes.map((m) => ({ mesh: m, bounds: getMeshWorldBounds(m) }));
  let target;
  if (mode.edge === "center") {
    // 中心对齐：各形状中心取平均值
    const vals = boundsList.map((b) => edgeValue(b.bounds, mode.axis, "center"));
    target = vals.reduce((a, b) => a + b, 0) / vals.length;
  } else {
    // 正负方向对齐：以最后选中的形状为基准
    const ref = boundsList[boundsList.length - 1];
    target = edgeValue(ref.bounds, mode.axis, mode.edge);
  }
  for (const { mesh, bounds } of boundsList) {
    const current = edgeValue(bounds, mode.axis, mode.edge === "center" ? "center" : mode.edge);
    const delta = new Vector3(0, 0, 0);
    delta[mode.axis] = target - current;
    deltas.set(mesh.name, delta);
  }
  return deltas;
}

/** 等间距分布（沿轴） */
export function computeDistributeDeltas(meshes, axis = "x") {
  const deltas = new Map();
  if (!meshes || meshes.length < 3) {
    return deltas;
  }
  const items = meshes
    .map((m) => ({ mesh: m, bounds: getMeshWorldBounds(m) }))
    .sort((a, b) => a.bounds.center[axis] - b.bounds.center[axis]);
  const first = items[0].bounds.center[axis];
  const last = items[items.length - 1].bounds.center[axis];
  const span = last - first;
  const step = span / (items.length - 1);
  items.forEach((item, i) => {
    const target = first + step * i;
    const delta = new Vector3(0, 0, 0);
    delta[axis] = target - item.bounds.center[axis];
    deltas.set(item.mesh.name, delta);
  });
  return deltas;
}
