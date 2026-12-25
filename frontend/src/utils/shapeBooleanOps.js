/**
 * 形状布尔运算：并集 / 差集 / 交集（基于 csg.js BSP）
 * 路径: frontend/src/utils/shapeBooleanOps.js
 *
 * 适用对象：带三角面网格的实体形状（标准体、棱台/球/柱等、自定义闭合体）。
 * 不适用：光照、Gizmo、场景网格等辅助层；无三角面或开放曲面。
 */

import CSG from "../vendor/csg.js";
import { Vector3, VertexBuffer, Mesh, VertexData } from "@babylonjs/core";
import {
  BOOLEAN_MAX_INPUT_TRIANGLES,
  BOOLEAN_MAX_OUTPUT_TRIANGLES
} from "../constants/playgroundConstants.js";

/** 布尔运算类型中文标签 */
export const BOOLEAN_OP_LABELS = {
  union: "并集",
  subtract: "差集",
  intersect: "交集"
};

/** 网格是否具备布尔运算所需三角面数据 */
export function canExtractMeshGeometry(mesh) {
  if (!mesh?.getVerticesData) {
    return false;
  }
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
  if (!positions?.length) {
    return false;
  }
  const indices = mesh.getIndices();
  if (indices?.length >= 3) {
    return true;
  }
  return positions.length >= 9;
}

/** 统计网格三角面数 */
export function countMeshTriangles(mesh) {
  const indices = mesh?.getIndices?.();
  if (indices?.length >= 3) {
    return Math.floor(indices.length / 3);
  }
  const positions = mesh?.getVerticesData?.(VertexBuffer.PositionKind);
  if (positions?.length >= 9) {
    return Math.floor(positions.length / 9);
  }
  return 0;
}

/**
 * 抽稀三角面索引（保持顺序采样，降低 CSG 复杂度）
 * @param {number[] | Uint32Array | Uint16Array} indices
 * @param {number} maxTriangles
 */
export function decimateTriangleIndices(indices, maxTriangles) {
  const triCount = Math.floor(indices.length / 3);
  if (triCount <= maxTriangles) {
    return Array.from(indices);
  }
  const stride = Math.ceil(triCount / maxTriangles);
  const out = [];
  for (let t = 0; t < triCount; t += stride) {
    const i = t * 3;
    out.push(indices[i], indices[i + 1], indices[i + 2]);
  }
  return out;
}

/**
 * 从 Babylon 网格提取世界空间三角面并构建 CSG
 * @param {import("@babylonjs/core").Mesh} mesh
 */
export function meshToCsg(mesh) {
  if (!canExtractMeshGeometry(mesh)) {
    return null;
  }
  mesh.computeWorldMatrix(true);
  const wm = mesh.getWorldMatrix();
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
  let indices = mesh.getIndices();
  if (!indices?.length) {
    indices = [];
    const vertCount = positions.length / 3;
    for (let i = 0; i < vertCount; i += 1) {
      indices.push(i);
    }
  } else {
    indices = Array.from(indices);
  }

  const rawTriCount = Math.floor(indices.length / 3);
  if (rawTriCount > BOOLEAN_MAX_INPUT_TRIANGLES) {
    indices = decimateTriangleIndices(indices, BOOLEAN_MAX_INPUT_TRIANGLES);
  }

  const polygons = [];
  const tmp = new Vector3();
  const triCount = Math.floor(indices.length / 3);

  for (let t = 0; t < triCount; t += 1) {
    const worldPts = [];
    for (let j = 0; j < 3; j += 1) {
      const vi = indices[t * 3 + j] * 3;
      tmp.set(positions[vi], positions[vi + 1], positions[vi + 2]);
      worldPts.push(Vector3.TransformCoordinates(tmp, wm));
    }
    const e1 = worldPts[1].subtract(worldPts[0]);
    const e2 = worldPts[2].subtract(worldPts[0]);
    const faceNormal = Vector3.Cross(e1, e2);
    if (faceNormal.lengthSquared() < 1e-16) {
      continue;
    }
    faceNormal.normalize();
    const csgNormal = new CSG.Vector(faceNormal.x, faceNormal.y, faceNormal.z);
    const verts = worldPts.map(
      (p) => new CSG.Vertex(new CSG.Vector(p.x, p.y, p.z), csgNormal)
    );
    polygons.push(new CSG.Polygon(verts));
  }

  if (!polygons.length) {
    return null;
  }
  return CSG.fromPolygons(polygons);
}

/**
 * CSG 结果直接三角化（避免点云 + 共面聚类的 O(n³) 重建）
 * @returns {{ positions: number[], indices: number[], triangleCount: number, polygonCount: number }}
 */
export function csgToMeshData(csg) {
  const polys = csg.toPolygons();
  const positions = [];
  const indices = [];
  const keyToIndex = new Map();

  const pushPos = (p) => {
    const key = `${p.x.toFixed(4)},${p.y.toFixed(4)},${p.z.toFixed(4)}`;
    let idx = keyToIndex.get(key);
    if (idx === undefined) {
      idx = positions.length / 3;
      positions.push(p.x, p.y, p.z);
      keyToIndex.set(key, idx);
    }
    return idx;
  };

  for (const poly of polys) {
    const vs = poly.vertices;
    if (!vs || vs.length < 3) {
      continue;
    }
    const i0 = pushPos(vs[0].pos);
    for (let i = 1; i < vs.length - 1; i += 1) {
      indices.push(i0, pushPos(vs[i].pos), pushPos(vs[i + 1].pos));
    }
  }

  const meshData = {
    positions,
    indices,
    triangleCount: Math.floor(indices.length / 3),
    polygonCount: polys.length
  };
  return meshData;
}

/**
 * 对两个网格执行布尔运算
 * @param {'union'|'subtract'|'intersect'} op
 * @returns {{ ok: boolean, meshData?: object, message?: string, stats?: object }}
 */
export function booleanMeshes(meshA, meshB, op) {
  const t0 = performance.now();

  const csgA = meshToCsg(meshA);
  if (!csgA) {
    return {
      ok: false,
      message: `无法提取主体形状「${meshA?.name || "形状1"}」的三角面几何，请确认其为实体网格。`
    };
  }
  const csgB = meshToCsg(meshB);
  if (!csgB) {
    return {
      ok: false,
      message: `无法提取工具形状「${meshB?.name || "形状2"}」的三角面几何，请确认其为实体网格。`
    };
  }

  let result;
  try {
    // 注：csg.js 在当前网格绕序下 union/intersect 行为与语义对调，按 UI 语义映射调用
    if (op === "union") {
      result = csgA.intersect(csgB);
    } else if (op === "subtract") {
      result = csgA.subtract(csgB);
    } else if (op === "intersect") {
      result = csgA.union(csgB);
    } else {
      return { ok: false, message: "未知布尔运算类型。" };
    }
  } catch (err) {
    return { ok: false, message: err?.message || "布尔运算失败。" };
  }

  const meshData = csgToMeshData(result);
  if (meshData.triangleCount < 1) {
    return { ok: false, message: "运算结果为空或退化，请调整形状位置后重试。" };
  }
  if (meshData.triangleCount > BOOLEAN_MAX_OUTPUT_TRIANGLES) {
    return {
      ok: false,
      message: `运算结果三角面过多（${meshData.triangleCount}），请缩小形状或降低曲面细分后重试。`
    };
  }

  const stats = {
    durationMs: Math.round(performance.now() - t0),
    outputTriangles: meshData.triangleCount,
    outputPolygons: meshData.polygonCount
  };
  return { ok: true, meshData, stats };
}

/**
 * 将三角网格数据应用到 Babylon Mesh
 */
export function applyBooleanMeshData(scene, name, meshData) {
  const { positions, indices } = meshData;
  if (!positions?.length || !indices?.length) {
    return null;
  }
  const mesh = new Mesh(name, scene);
  const vd = new VertexData();
  vd.positions = positions;
  vd.indices = indices;
  vd.normals = [];
  VertexData.ComputeNormals(positions, indices, vd.normals);
  vd.applyToMesh(mesh);
  return mesh;
}

/**
 * 在场景中创建布尔结果网格
 */
export function createBooleanResultMesh(scene, name, meshData, sourceSpec) {
  const mesh = applyBooleanMeshData(scene, name, meshData);
  if (!mesh) {
    return null;
  }
  const spec = {
    ...(sourceSpec || {}),
    kind: "customMultiFaceSolid",
    booleanResult: true,
    booleanTriangleMesh: {
      positions: meshData.positions.slice(),
      indices: meshData.indices.slice()
    },
    points: []
  };
  mesh.metadata = { ...(mesh.metadata || {}), shapeSpec: spec };
  return mesh;
}

/** 从已保存的 shapeSpec 重建布尔结果网格 */
export function rebuildBooleanMeshFromSpec(scene, name, spec, metaBase = {}) {
  const tm = spec?.booleanTriangleMesh;
  if (!tm?.positions?.length || !tm?.indices?.length) {
    return null;
  }
  const mesh = applyBooleanMeshData(scene, name, {
    positions: tm.positions,
    indices: tm.indices
  });
  if (!mesh) {
    return null;
  }
  mesh.metadata = { ...metaBase, shapeSpec: { ...spec } };
  return mesh;
}
