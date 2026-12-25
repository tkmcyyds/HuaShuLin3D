/**
 * 圆柱、圆锥、圆台、棱台等基元形状网格构建与放置计算
 * 路径: frontend/src/utils/shapePrimitiveBuilders.js
 */
import { MeshBuilder } from "@babylonjs/core";

/** 可编辑的基元形状 kind 列表 */
export const PRIMITIVE_SHAPE_KINDS = ["cylinder", "cone", "frustum", "prismFrustum"];

/** 可在调整工具中重建网格的形状 kind（含原有类型） */
export const REBUILDABLE_SHAPE_KINDS = [
  "cube",
  "sphere",
  "ellipsoid",
  "polyhedron",
  ...PRIMITIVE_SHAPE_KINDS
];

/** 默认尺寸参数（添加形状 / 调整面板共用） */
export function defaultPrimitiveShapeParams() {
  return {
    cylRadius: 0.5,
    cylHeight: 1,
    coneRadius: 0.5,
    coneHeight: 1,
    frustumRadiusBottom: 0.5,
    frustumRadiusTop: 0.3,
    frustumHeight: 1,
    prismSides: 6,
    prismBottomSize: 1,
    prismTopSize: 0.6,
    prismHeight: 1
  };
}

function clampPositive(v, fallback) {
  return Math.max(0.01, Number(v) || fallback);
}

function clampSides(v) {
  return Math.max(3, Math.round(Number(v) || 6));
}

/** 沿 Y 轴圆柱体的支撑半径（用于放置偏移） */
export function getYAxisSolidPlacementOffset(normal, halfHeight, radius) {
  const nx = normal?.x ?? 0;
  const ny = normal?.y ?? 1;
  const nz = normal?.z ?? 0;
  const lenSq = nx * nx + ny * ny + nz * nz;
  const scale = lenSq > 1e-8 ? 1 / Math.sqrt(lenSq) : 1;
  const n = { x: nx * scale, y: ny * scale, z: nz * scale };
  const hh = Math.max(0.005, halfHeight);
  const r = Math.max(0.005, radius);
  const xy = Math.sqrt(n.x * n.x + n.z * n.z);
  return Math.abs(n.y) * hh + xy * r;
}

export function buildCylinderMesh(scene, name, radius, height) {
  const r = clampPositive(radius, 0.5);
  const h = clampPositive(height, 1);
  return MeshBuilder.CreateCylinder(
    name,
    { height: h, diameterTop: r * 2, diameterBottom: r * 2, tessellation: 32 },
    scene
  );
}

export function buildConeMesh(scene, name, radius, height) {
  const r = clampPositive(radius, 0.5);
  const h = clampPositive(height, 1);
  return MeshBuilder.CreateCylinder(
    name,
    { height: h, diameterTop: 0, diameterBottom: r * 2, tessellation: 32 },
    scene
  );
}

export function buildFrustumMesh(scene, name, radiusBottom, radiusTop, height) {
  const rb = clampPositive(radiusBottom, 0.5);
  const rt = clampPositive(radiusTop, 0.3);
  const h = clampPositive(height, 1);
  return MeshBuilder.CreateCylinder(
    name,
    { height: h, diameterTop: rt * 2, diameterBottom: rb * 2, tessellation: 32 },
    scene
  );
}

export function buildPrismFrustumMesh(scene, name, sides, bottomSize, topSize, height) {
  const n = clampSides(sides);
  const sb = clampPositive(bottomSize, 1);
  const st = clampPositive(topSize, 0.6);
  const h = clampPositive(height, 1);
  return MeshBuilder.CreateCylinder(
    name,
    { height: h, diameterTop: st, diameterBottom: sb, tessellation: n },
    scene
  );
}

export function isPrimitiveShapeKind(kind) {
  return PRIMITIVE_SHAPE_KINDS.includes(kind);
}

/** 从表单或 spec 提取基元参数字段 */
export function pickPrimitiveParams(source) {
  const d = defaultPrimitiveShapeParams();
  const s = source || {};
  return {
    cylRadius: clampPositive(s.cylRadius, d.cylRadius),
    cylHeight: clampPositive(s.cylHeight, d.cylHeight),
    coneRadius: clampPositive(s.coneRadius, d.coneRadius),
    coneHeight: clampPositive(s.coneHeight, d.coneHeight),
    frustumRadiusBottom: clampPositive(s.frustumRadiusBottom, d.frustumRadiusBottom),
    frustumRadiusTop: clampPositive(s.frustumRadiusTop, d.frustumRadiusTop),
    frustumHeight: clampPositive(s.frustumHeight, d.frustumHeight),
    prismSides: clampSides(s.prismSides),
    prismBottomSize: clampPositive(s.prismBottomSize, d.prismBottomSize),
    prismTopSize: clampPositive(s.prismTopSize, d.prismTopSize),
    prismHeight: clampPositive(s.prismHeight, d.prismHeight)
  };
}

export function buildPrimitiveShapeMesh(scene, name, kind, params) {
  const p = pickPrimitiveParams(params);
  switch (kind) {
    case "cylinder":
      return buildCylinderMesh(scene, name, p.cylRadius, p.cylHeight);
    case "cone":
      return buildConeMesh(scene, name, p.coneRadius, p.coneHeight);
    case "frustum":
      return buildFrustumMesh(
        scene,
        name,
        p.frustumRadiusBottom,
        p.frustumRadiusTop,
        p.frustumHeight
      );
    case "prismFrustum":
      return buildPrismFrustumMesh(
        scene,
        name,
        p.prismSides,
        p.prismBottomSize,
        p.prismTopSize,
        p.prismHeight
      );
    default:
      return null;
  }
}

export function getPrimitiveGeomKey(kind, params) {
  const p = pickPrimitiveParams(params);
  switch (kind) {
    case "cylinder":
      return `cy:${p.cylRadius},${p.cylHeight}`;
    case "cone":
      return `co:${p.coneRadius},${p.coneHeight}`;
    case "frustum":
      return `fr:${p.frustumRadiusBottom},${p.frustumRadiusTop},${p.frustumHeight}`;
    case "prismFrustum":
      return `pf:${p.prismSides},${p.prismBottomSize},${p.prismTopSize},${p.prismHeight}`;
    default:
      return null;
  }
}

export function getPrimitivePlacementOffset(kind, normal, params) {
  const p = pickPrimitiveParams(params);
  switch (kind) {
    case "cylinder":
      return getYAxisSolidPlacementOffset(normal, p.cylHeight / 2, p.cylRadius);
    case "cone":
      return getYAxisSolidPlacementOffset(normal, p.coneHeight / 2, p.coneRadius);
    case "frustum":
      return getYAxisSolidPlacementOffset(
        normal,
        p.frustumHeight / 2,
        Math.max(p.frustumRadiusBottom, p.frustumRadiusTop)
      );
    case "prismFrustum":
      return getYAxisSolidPlacementOffset(
        normal,
        p.prismHeight / 2,
        Math.max(p.prismBottomSize, p.prismTopSize) / 2
      );
    default:
      return null;
  }
}

export function allocatePrimitiveShapeName(kind, idx) {
  switch (kind) {
    case "cylinder":
      return `shape-cylinder-${idx}`;
    case "cone":
      return `shape-cone-${idx}`;
    case "frustum":
      return `shape-frustum-${idx}`;
    case "prismFrustum":
      return `shape-prism-frustum-${idx}`;
    default:
      return null;
  }
}

/** 构建写入 metadata 的 shapeSpec 基元字段 */
export function buildPrimitiveShapeSpecFields(kind, params) {
  const p = pickPrimitiveParams(params);
  return { kind, ...p };
}

/** 从 spec.kind 或 mesh 名称推断基元类型 */
export function inferPrimitiveKindFromSpec(spec, meshName = "") {
  const rawKind =
    typeof spec?.kind === "string" ? spec.kind.trim().toLowerCase() : "";
  if (rawKind === "cylinder") {
    return "cylinder";
  }
  if (rawKind === "cone") {
    return "cone";
  }
  if (rawKind === "frustum" || rawKind === "truncatedcone") {
    return "frustum";
  }
  if (
    rawKind === "prismfrustum" ||
    rawKind === "prism_frustum" ||
    rawKind === "prism-frustum"
  ) {
    return "prismFrustum";
  }
  const n = (meshName || "").toLowerCase();
  if (n.includes("shape-cylinder") || n.includes("cylinder")) {
    return "cylinder";
  }
  if (n.includes("shape-cone") || (n.includes("cone") && !n.includes("frustum"))) {
    return "cone";
  }
  if (n.includes("shape-frustum") || n.includes("frustum")) {
    return "frustum";
  }
  if (n.includes("shape-prism-frustum") || n.includes("prism-frustum")) {
    return "prismFrustum";
  }
  return null;
}

/** 将 spec 或包围盒尺寸写入 adjustForm 的基元字段 */
export function hydratePrimitiveParamsToTarget(target, spec, mesh) {
  const d = defaultPrimitiveShapeParams();
  const t = target || {};
  const kind = spec?.kind;
  if (kind === "cylinder" || kind === "cone" || kind === "frustum" || kind === "prismFrustum") {
    Object.assign(t, pickPrimitiveParams({ ...d, ...spec }));
    return;
  }
  const bi = mesh?.getBoundingInfo?.();
  const ex = bi?.boundingBox?.extendSize;
  if (!ex) {
    Object.assign(t, d);
    return;
  }
  const rxz = Math.max(ex.x, ex.z);
  const inferred = inferPrimitiveKindFromSpec(spec, mesh?.name);
  if (inferred === "cylinder") {
    t.cylRadius = Math.max(0.01, rxz);
    t.cylHeight = Math.max(0.01, ex.y * 2);
  } else if (inferred === "cone") {
    t.coneRadius = Math.max(0.01, rxz);
    t.coneHeight = Math.max(0.01, ex.y * 2);
  } else if (inferred === "frustum") {
    t.frustumRadiusBottom = Math.max(0.01, rxz);
    t.frustumRadiusTop = Math.max(0.01, rxz * 0.6);
    t.frustumHeight = Math.max(0.01, ex.y * 2);
  } else if (inferred === "prismFrustum") {
    t.prismSides = d.prismSides;
    t.prismBottomSize = Math.max(0.01, ex.x * 2);
    t.prismTopSize = Math.max(0.01, ex.x * 1.2);
    t.prismHeight = Math.max(0.01, ex.y * 2);
  } else {
    Object.assign(t, d);
  }
}
