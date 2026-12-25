/**
 * 自定义形状闭合体：共面聚类、凸包/耳切 triangulation 与网格生成
 * 路径: frontend/src/utils/customSolidMesh.js
 *
 * Babylon.js 说明：
 * - 官方自定义网格入口是 VertexData + Mesh（本文件采用的方式）
 * - MeshBuilder.ExtrudePolygon / PolygonMeshBuilder 仅适用于 XoZ 平面 2D 轮廓挤出，无法表达任意 3D 顶点折线
 * - CreatePolyhedron 等为固定 catalog，不能替代用户逐点绘制的多面体
 */

import { Vector3, Mesh, VertexData } from "@babylonjs/core";
import { CUSTOM_SOLID_COPLANAR_TOLERANCE } from "../constants/playgroundConstants.js";

function planeFromTriple(verts, i, j, k) {
  const A = verts[i];
  const B = verts[j];
  const C = verts[k];
  const ab = B.clone().subtract(A);
  const ac = C.clone().subtract(A);
  const n = Vector3.Cross(ab, ac);
  if (n.lengthSquared() < 1e-16) {
    return null;
  }
  return { O: A.clone(), N: n.normalize() };
}

function pointPlaneDistance(p, O, N) {
  return Math.abs(Vector3.Dot(p.clone().subtract(O), N));
}

function enumerateCoplanarClusters(verts, tol) {
  const n = verts.length;
  const seen = new Set();
  const clusters = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      for (let k = j + 1; k < n; k++) {
        const pl = planeFromTriple(verts, i, j, k);
        if (!pl) {
          continue;
        }
        const { O, N } = pl;
        const inds = [];
        for (let m = 0; m < n; m++) {
          if (pointPlaneDistance(verts[m], O, N) <= tol) {
            inds.push(m);
          }
        }
        if (inds.length < 3) {
          continue;
        }
        inds.sort((a, b) => a - b);
        const key = inds.join(",");
        if (seen.has(key)) {
          continue;
        }
        seen.add(key);
        clusters.push({ indices: inds, O, N });
      }
    }
  }
  return clusters;
}

function planeUVBasis(verts, clusterIndices, O, N) {
  for (let a = 0; a < clusterIndices.length; a++) {
    for (let b = 0; b < clusterIndices.length; b++) {
      if (a === b) {
        continue;
      }
      const ia = clusterIndices[a];
      const ib = clusterIndices[b];
      const d = verts[ib].clone().subtract(verts[ia]);
      const along = N.clone().scale(Vector3.Dot(d, N));
      const inPlane = d.subtract(along);
      if (inPlane.lengthSquared() > 1e-12) {
        const U = inPlane.normalize();
        const V = Vector3.Cross(N, U);
        if (V.lengthSquared() < 1e-14) {
          return null;
        }
        V.normalize();
        return { U, V };
      }
    }
  }
  return null;
}

function convexHull2DMono(ptsWithIdx) {
  const pts = ptsWithIdx.slice().sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));
  if (pts.length < 3) {
    return null;
  }
  const cross = (o, a, b) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  const hull = lower.concat(upper);
  return hull.length >= 3 ? hull : null;
}

function fanTrianglesFromHull(hull) {
  const tris = [];
  const m = hull.length;
  if (m < 3) {
    return tris;
  }
  const i0 = hull[0].idx;
  for (let t = 1; t < m - 1; t++) {
    tris.push([i0, hull[t].idx, hull[t + 1].idx]);
  }
  return tris;
}

function triangleKey(a, b, c) {
  const s = [a, b, c].sort((x, y) => x - y);
  return `${s[0]},${s[1]},${s[2]}`;
}

/** 统一平面法线符号，便于合并同一几何平面上的多个聚类 */
function canonicalPlaneNormal(N) {
  const n = N.clone().normalize();
  if (
    n.x < -1e-6 ||
    (Math.abs(n.x) <= 1e-6 && n.y < -1e-6) ||
    (Math.abs(n.x) <= 1e-6 && Math.abs(n.y) <= 1e-6 && n.z < 0)
  ) {
    n.scaleInPlace(-1);
  }
  return n;
}

/** 将共面容差量化后的平面键（法线 + 有符号距离） */
function planeGroupKey(O, N, tol) {
  const cn = canonicalPlaneNormal(N);
  const d = Vector3.Dot(O, cn);
  const q = (v) => Math.round(v / tol);
  return `${q(cn.x)},${q(cn.y)},${q(cn.z)},${q(d)}`;
}

/** 两平面是否可视为同一几何平面（法线平行且距离在容差内） */
function areSameGeometricPlane(N1, O1, N2, O2, tol) {
  const n1 = canonicalPlaneNormal(N1);
  let n2 = canonicalPlaneNormal(N2);
  const dot = Vector3.Dot(n1, n2);
  if (dot < 0) {
    n2 = n2.scale(-1);
  }
  if (Vector3.Dot(n1, n2) < 0.9995) {
    return false;
  }
  return pointPlaneDistance(O2, O1, n1) <= tol * 1.5;
}

/**
 * 合并落在同一平面上的聚类，避免同一面被多次扇分三角化产生 z-fighting 噪点
 */
function mergeCoplanarClusters(clusters, verts, tol, centroid) {
  const groups = new Map();
  for (const cl of clusters) {
    const key = planeGroupKey(cl.O, cl.N, tol);
    if (!groups.has(key)) {
      groups.set(key, { indices: new Set(), O: cl.O.clone(), N: canonicalPlaneNormal(cl.N) });
    }
    const g = groups.get(key);
    for (const idx of cl.indices) {
      g.indices.add(idx);
    }
  }

  let merged = [];
  for (const g of groups.values()) {
    const indices = [...g.indices];
    if (indices.length < 3) {
      continue;
    }
    const plane = refitPlaneFromIndices(verts, indices, centroid);
    if (!plane) {
      continue;
    }
    merged.push({ indices, O: plane.O, N: plane.N });
  }

  // 二次合并：量化键边界上的近似同平面，避免对角线重复三角化
  const absorbed = new Set();
  const refined = [];
  for (let i = 0; i < merged.length; i++) {
    if (absorbed.has(i)) {
      continue;
    }
    const indices = new Set(merged[i].indices);
    let O = merged[i].O;
    let N = merged[i].N;
    for (let j = i + 1; j < merged.length; j++) {
      if (absorbed.has(j)) {
        continue;
      }
      if (areSameGeometricPlane(N, O, merged[j].N, merged[j].O, tol)) {
        for (const idx of merged[j].indices) {
          indices.add(idx);
        }
        absorbed.add(j);
      }
    }
    const plane = refitPlaneFromIndices(verts, [...indices], centroid);
    if (plane) {
      refined.push({ indices: [...indices], O: plane.O, N: plane.N });
    }
    absorbed.add(i);
  }
  return refined;
}

/** 从顶点索引组重新拟合平面（避免合并后仍用旧 triple 的 O/N） */
function refitPlaneFromIndices(verts, indices, centroid) {
  const n = indices.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      for (let k = j + 1; k < n; k++) {
        const pl = planeFromTriple(verts, indices[i], indices[j], indices[k]);
        if (pl) {
          pl.N = orientPlaneNormalOutward(pl.N, pl.O, centroid);
          return pl;
        }
      }
    }
  }
  return null;
}

/** 将平面法线调整为指向闭合体外部（相对顶点质心） */
function orientPlaneNormalOutward(N, planeO, centroid) {
  const n = N.clone().normalize();
  if (Vector3.Dot(centroid.clone().subtract(planeO), n) > 0) {
    n.scaleInPlace(-1);
  }
  return n;
}

/**
 * 以质心为准翻转三角 winding，使面法线朝外
 */
function orientTriangleOutward(verts, ia, ib, ic, centroid) {
  const a = verts[ia];
  const b = verts[ib];
  const c = verts[ic];
  const ab = b.clone().subtract(a);
  const ac = c.clone().subtract(a);
  const n = Vector3.Cross(ab, ac);
  if (n.lengthSquared() < 1e-20) {
    return [ia, ib, ic];
  }
  n.normalize();
  const center = a.clone().add(b).add(c).scale(1 / 3);
  const toCentroid = centroid.clone().subtract(center);
  if (Vector3.Dot(n, toCentroid) > 0) {
    return [ia, ic, ib];
  }
  return [ia, ib, ic];
}

function computeCentroid(verts) {
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const p of verts) {
    cx += p.x;
    cy += p.y;
    cz += p.z;
  }
  const n = verts.length;
  return new Vector3(cx / n, cy / n, cz / n);
}

function vector3FromPoint(p) {
  if (p instanceof Vector3) {
    return p;
  }
  return new Vector3(Number(p.x) || 0, Number(p.y) || 0, Number(p.z) || 0);
}

/** 从 shapeSpec.points 或 Vector3[] 解析顶点 */
export function customSolidParseVertices(points) {
  if (!Array.isArray(points) || points.length < 3) {
    return [];
  }
  return points.map(vector3FromPoint);
}

/**
 * 仅做几何分析（不创建 Mesh），供导出日志与调试
 * @returns {object | null}
 */
export function customSolidAnalyzeGeometry(verts, tol) {
  if (!Array.isArray(verts) || verts.length < 3) {
    return null;
  }
  const centroid = computeCentroid(verts);
  const rawClusters = enumerateCoplanarClusters(verts, tol);
  const clusters = mergeCoplanarClusters(rawClusters, verts, tol, centroid);
  const triDedup = new Map();
  let skippedBasis = 0;
  let skippedHull = 0;

  for (const cl of clusters) {
    const basis = planeUVBasis(verts, cl.indices, cl.O, cl.N);
    if (!basis) {
      skippedBasis += 1;
      continue;
    }
    const { U, V } = basis;
    const pts2d = cl.indices.map((idx) => {
      const d = verts[idx].clone().subtract(cl.O);
      return { x: Vector3.Dot(d, U), y: Vector3.Dot(d, V), idx };
    });
    const hull = convexHull2DMono(pts2d);
    if (!hull) {
      skippedHull += 1;
      continue;
    }
    let area2 = 0;
    for (let hi = 0; hi < hull.length; hi++) {
      const hj = (hi + 1) % hull.length;
      area2 += hull[hi].x * hull[hj].y - hull[hj].x * hull[hi].y;
    }
    const hullOrdered = area2 < 0 ? hull.slice().reverse() : hull.slice();
    const fanTris = fanTrianglesFromHull(hullOrdered);
    for (const tri of fanTris) {
      const [ia, ib, ic] = orientTriangleOutward(verts, tri[0], tri[1], tri[2], centroid);
      const key = triangleKey(ia, ib, ic);
      if (!triDedup.has(key)) {
        triDedup.set(key, [ia, ib, ic]);
      }
    }
  }

  let inward = 0;
  let outward = 0;
  for (const [, t] of triDedup) {
    const [ia, ib, ic] = t;
    const a = verts[ia];
    const b = verts[ib];
    const c = verts[ic];
    const ab = b.clone().subtract(a);
    const ac = c.clone().subtract(a);
    const n = Vector3.Cross(ab, ac);
    if (n.lengthSquared() < 1e-20) {
      continue;
    }
    n.normalize();
    const center = a.clone().add(b).add(c).scale(1 / 3);
    const toCentroid = centroid.clone().subtract(center);
    if (Vector3.Dot(n, toCentroid) > 0) {
      inward += 1;
    } else {
      outward += 1;
    }
  }

  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  let maxPlaneDist = 0;
  for (const p of verts) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    minZ = Math.min(minZ, p.z);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
    maxZ = Math.max(maxZ, p.z);
  }
  if (clusters.length === 1 && clusters[0].indices.length === verts.length) {
    const pl = refitPlaneFromIndices(verts, clusters[0].indices, centroid);
    if (pl) {
      for (const p of verts) {
        maxPlaneDist = Math.max(maxPlaneDist, pointPlaneDistance(p, pl.O, pl.N));
      }
    }
  }

  const extent = {
    x: maxX - minX,
    y: maxY - minY,
    z: maxZ - minZ,
  };

  return {
    vertexCount: verts.length,
    rawClusterCount: rawClusters.length,
    mergedClusterCount: clusters.length,
    triangleCount: triDedup.size,
    skippedBasis,
    skippedHull,
    inwardTriangleCount: inward,
    outwardTriangleCount: outward,
    likelyCoplanarSolid: clusters.length === 1 && clusters[0].indices.length === verts.length,
    maxVertexPlaneDistance: maxPlaneDist,
    coplanarTolerance: tol,
    boundingExtent: extent,
    centroid: { x: centroid.x, y: centroid.y, z: centroid.z },
  };
}

/**
 * 收集场景中自定义形状的导出诊断信息
 * @param {import("@babylonjs/core").AbstractMesh[]} meshes
 */
export function customSolidCollectExportDiagnostics(meshes) {
  const items = [];
  for (const mesh of meshes) {
    if (!mesh || mesh.isDisposed?.()) {
      continue;
    }
    const spec = mesh.metadata?.shapeSpec;
    if (spec?.kind !== "customMultiFaceSolid") {
      continue;
    }
    const tol = Number(spec.coplanarTolerance) || 0.08;
    const verts = customSolidParseVertices(spec.points);
    const geometry = customSolidAnalyzeGeometry(verts, tol);
    const mat = mesh.material;
    items.push({
      meshName: mesh.name,
      shapeKind: spec.kind,
      vertexCount: verts.length,
      geometry,
      material: {
        hasMaterial: !!mat,
        backFaceCulling: mat?.backFaceCulling,
        twoSidedLighting: mat?.twoSidedLighting,
        disableLighting: mat?.disableLighting,
        diffuseHex: mat?.diffuseColor
          ? `#${mat.diffuseColor.r.toFixed(3)},${mat.diffuseColor.g.toFixed(3)},${mat.diffuseColor.b.toFixed(3)}`
          : null,
        ambientHex: mat?.ambientColor
          ? `#${mat.ambientColor.r.toFixed(3)},${mat.ambientColor.g.toFixed(3)},${mat.ambientColor.b.toFixed(3)}`
          : null,
      },
      renderFlags: {
        receiveShadows: mesh.receiveShadows,
        visibility: mesh.visibility,
        hasNormals: !!mesh.isVerticesDataPresent?.(VertexData.NormalKind),
        triangleCount: mesh.getIndices?.()?.length
          ? mesh.getIndices().length / 3
          : null,
        renderVertexCount: mesh.getVerticesData?.("position")?.length
          ? mesh.getVerticesData("position").length / 3
          : null,
      },
    });
  }
  return items;
}

/**
 * 收集带平面 UV 基的三角面（用于网格构建与 UV 写入）
 * @returns {{ ia: number, ib: number, ic: number, U: import("@babylonjs/core").Vector3, V: import("@babylonjs/core").Vector3, O: import("@babylonjs/core").Vector3 }[]}
 */
function customSolidCollectTrianglesWithBasis(verts, tol) {
  if (!Array.isArray(verts) || verts.length < 3) {
    return [];
  }
  const centroid = computeCentroid(verts);
  const rawClusters = enumerateCoplanarClusters(verts, tol);
  const clusters = mergeCoplanarClusters(rawClusters, verts, tol, centroid);
  const triDedup = new Map();
  const triList = [];

  for (const cl of clusters) {
    const basis = planeUVBasis(verts, cl.indices, cl.O, cl.N);
    if (!basis) {
      continue;
    }
    const { U, V } = basis;
    const pts2d = cl.indices.map((idx) => {
      const d = verts[idx].clone().subtract(cl.O);
      return { x: Vector3.Dot(d, U), y: Vector3.Dot(d, V), idx };
    });
    const hull = convexHull2DMono(pts2d);
    if (!hull) {
      continue;
    }
    let area2 = 0;
    for (let hi = 0; hi < hull.length; hi++) {
      const hj = (hi + 1) % hull.length;
      area2 += hull[hi].x * hull[hj].y - hull[hj].x * hull[hi].y;
    }
    const hullOrdered = area2 < 0 ? hull.slice().reverse() : hull.slice();
    const fanTris = fanTrianglesFromHull(hullOrdered);
    for (const tri of fanTris) {
      const [ia, ib, ic] = orientTriangleOutward(verts, tri[0], tri[1], tri[2], centroid);
      const key = triangleKey(ia, ib, ic);
      if (triDedup.has(key)) {
        continue;
      }
      triDedup.set(key, true);
      triList.push({ ia, ib, ic, U, V, O: cl.O.clone() });
    }
  }
  return triList;
}

/**
 * 展开三角面顶点并写入平面 UV（世界 mm 坐标，供纹理/图片填充平铺）
 */
function customSolidBuildExpandedVertexData(verts, tol) {
  const tris = customSolidCollectTrianglesWithBasis(verts, tol);
  if (!tris.length) {
    return null;
  }

  const positions = [];
  const uvs = [];
  const indices = [];
  let vertexIndex = 0;

  for (const { ia, ib, ic, U, V, O } of tris) {
    for (const idx of [ia, ib, ic]) {
      const p = verts[idx];
      positions.push(p.x, p.y, p.z);
      const d = p.clone().subtract(O);
      uvs.push(Vector3.Dot(d, U), Vector3.Dot(d, V));
      indices.push(vertexIndex);
      vertexIndex += 1;
    }
  }

  return {
    positions,
    uvs,
    indices,
    triangleCount: tris.length,
    mergedClusterCount: new Set(tris.map((t) => t.O.asArray().join(","))).size
  };
}

/**
 * 为已有自定义闭合体补写平面 UV（旧网格无 UV 或切换纹理填充时调用）
 * @returns {boolean} 是否成功写入
 */
export function customSolidEnsurePlanarUVs(mesh, shapeSpec) {
  if (!mesh || mesh.isDisposed?.()) {
    return false;
  }
  const spec = shapeSpec || mesh.metadata?.shapeSpec;
  if (spec?.kind !== "customMultiFaceSolid") {
    return false;
  }
  if (
    mesh.metadata?.customSolidUvSpace === "mm" &&
    mesh.isVerticesDataPresent?.(VertexData.UVKind)
  ) {
    return true;
  }

  const verts = customSolidParseVertices(spec.points);
  const tol = Number(spec.coplanarTolerance) || CUSTOM_SOLID_COPLANAR_TOLERANCE;
  const data = customSolidBuildExpandedVertexData(verts, tol);
  if (!data) {
    return false;
  }

  const vd = new VertexData();
  vd.positions = data.positions;
  vd.indices = data.indices;
  vd.uvs = data.uvs;
  vd.normals = [];
  VertexData.ComputeNormals(data.positions, data.indices, vd.normals);
  vd.applyToMesh(mesh, true);

  mesh.metadata = {
    ...(mesh.metadata || {}),
    customSolidUvSpace: "mm",
    customSolidBuildInfo: {
      ...(mesh.metadata?.customSolidBuildInfo || {}),
      triangleCount: data.triangleCount,
      mergedClusterCount: data.mergedClusterCount,
      hasPlanarUv: true,
      flatShaded: false
    }
  };
  return true;
}

/**
 * 由多组共面顶点生成合并三角网格（每面为凸包扇分，无挤出）
 * @param {import("@babylonjs/core").Scene} scene
 * @param {string} name
 * @param {import("@babylonjs/core").Vector3[]} verts
 * @param {number} tol 共面容差
 */
export function customSolidBuildMultiFaceMesh(scene, name, verts, tol) {
  const analysis = customSolidAnalyzeGeometry(verts, tol);
  if (!analysis || analysis.triangleCount === 0) {
    return null;
  }

  const data = customSolidBuildExpandedVertexData(verts, tol);
  if (!data) {
    return null;
  }

  const mesh = new Mesh(name, scene);
  const vd = new VertexData();
  vd.positions = data.positions;
  vd.indices = data.indices;
  vd.uvs = data.uvs;
  vd.normals = [];
  VertexData.ComputeNormals(data.positions, data.indices, vd.normals);
  vd.applyToMesh(mesh);
  mesh.metadata = {
    ...(mesh.metadata || {}),
    customSolidUvSpace: "mm",
    customSolidBuildInfo: {
      triangleCount: data.triangleCount,
      mergedClusterCount: data.mergedClusterCount,
      hasPlanarUv: true,
      flatShaded: false
    }
  };
  return mesh;
}

