/**
 * Playground 网格过滤工具
 * 路径: frontend/src/utils/playgroundMeshFilter.js
 * 用途: 统一编辑辅助层与用户形状判定，供导出与 playground 业务共用
 */

/** 按 mesh.name 匹配的导出辅助层关键字（小写） */
const EXPORT_OVERLAY_NAME_HINTS = [
  "gizmo",
  "translate-gizmo",
  "rotate-gizmo",
  "scale-gizmo",
  "mirror-gizmo",
  "light-gizmo",
  "light-rotate",
  "light-ray",
  "light-direction",
  "custom-draw",
  "radial_axis_pick",
  "add-shape-ghost",
  "translate-vertex-handle",
];

/** 网格是否带有编辑辅助 metadata */
function hasEditorOverlayMetadata(mesh) {
  const meta = mesh?.metadata;
  if (!meta) {
    return false;
  }
  return (
    meta.isTransformGizmo ||
    meta.isTranslateGizmo ||
    meta.isTranslateVertexHandle ||
    meta.isAddShapeGhost ||
    meta.isCustomDrawOverlay ||
    meta.isRadialAxisPickOverlay ||
    meta.kind === "light" ||
    meta.kind === "light-root" ||
    meta.kind === "mirror" ||
    meta.kind === "mirror-center"
  );
}

/** 是否挂在 Gizmo 根节点下（RTT renderList 会忽略父级 isVisible，需显式排除） */
function isUnderEditorGizmoRoot(mesh) {
  let node = mesh?.parent;
  while (node) {
    const name = (node.name || "").toLowerCase();
    if (name.endsWith("-gizmo-root") || name.includes("light-gizmo")) {
      return true;
    }
    if (node.metadata?.isTransformGizmo && String(node.metadata?.kind || "").includes("root")) {
      return true;
    }
    node = node.parent;
  }
  return false;
}

/**
 * 是否为编辑辅助层网格（导出时隐藏）
 * @param {import("@babylonjs/core").AbstractMesh | null | undefined} mesh
 */
export function isEditorOverlayMesh(mesh) {
  if (!mesh || mesh.isDisposed() || mesh.name === "ground") {
    return false;
  }
  if (hasEditorOverlayMetadata(mesh)) {
    return true;
  }
  const name = (mesh.name || "").toLowerCase();
  if (
    name === "world-axes-xyz" ||
    name === "scene-grid" ||
    name === "scene-grid-xz"
  ) {
    return true;
  }
  return EXPORT_OVERLAY_NAME_HINTS.some((hint) => name.includes(hint));
}

/**
 * 是否应参与导出 RTT 渲染（排除 Gizmo / 辅助层 / 被禁用的节点）
 * @param {import("@babylonjs/core").AbstractMesh | null | undefined} mesh
 */
export function shouldIncludeMeshInExportRender(mesh) {
  if (!mesh || mesh.isDisposed?.()) {
    return false;
  }
  if (mesh.isVisible === false) {
    return false;
  }
  if (typeof mesh.isEnabled === "function" && !mesh.isEnabled()) {
    return false;
  }
  if (isEditorOverlayMesh(mesh) || isUnderEditorGizmoRoot(mesh)) {
    return false;
  }

  let node = mesh.parent;
  while (node) {
    if (node.isVisible === false) {
      return false;
    }
    if (typeof node.isEnabled === "function" && !node.isEnabled()) {
      return false;
    }
    if (isEditorOverlayMesh(node) || isUnderEditorGizmoRoot(node)) {
      return false;
    }
    node = node.parent;
  }
  return true;
}

/**
 * 是否为用户可编辑形状（排除地面、场景网格、坐标轴与各类 Gizmo 辅助层）
 * @param {import("@babylonjs/core").AbstractMesh | null | undefined} mesh
 */
export function isUserShapeMesh(mesh) {
  if (!mesh || mesh.name === "ground") {
    return false;
  }
  const disposed =
    typeof mesh.isDisposed === "function" ? mesh.isDisposed() : !!mesh.isDisposed;
  if (disposed) {
    return false;
  }
  if (isEditorOverlayMesh(mesh)) {
    return false;
  }
  const meta = mesh.metadata;
  if (!meta) {
    return true;
  }
  return !(
    meta.isTransformGizmo ||
    meta.isTranslateGizmo ||
    meta.isTranslateVertexHandle ||
    meta.isAddShapeGhost ||
    meta.isCustomDrawOverlay ||
    meta.isRadialAxisPickOverlay ||
    meta.isSceneGrid
  );
}

/**
 * 是否为用户形状网格（可参与导出内容与阴影投射）
 * @param {import("@babylonjs/core").AbstractMesh | null | undefined} mesh
 */
export function isExportContentMesh(mesh) {
  return isUserShapeMesh(mesh);
}
