/**
 * 环形阵列自定义旋转轴拾取（与自定义形状端点相同的平面 + 高度两步逻辑）
 * 路径: frontend/src/composables/playground/useRadialAxisPick.js
 */

import { MeshBuilder, Vector3, Color3, Matrix } from "@babylonjs/core";
import { CreateLineSystem } from "@babylonjs/core/Meshes/Builders/linesBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import {
  CUSTOM_DRAW_GRID_STEP,
  CUSTOM_DRAW_GRID_HALF_CELLS,
  CUSTOM_DRAW_PLANE_Z_EPS,
  CUSTOM_DRAW_PREVIEW_SPHERE_DIAM,
  CUSTOM_DRAW_CLICK_DRAG_THRESHOLD_SQ
} from "../../constants/playgroundConstants.js";
import { buildCustomAxisFromPoints } from "../../utils/shapeArrayAlign.js";

export { CUSTOM_DRAW_CLICK_DRAG_THRESHOLD_SQ };

export function playgroundRadialAxisPickData() {
  return {
    radialAxisPickActive: false,
    radialAxisPickSubStep: "plane",
    radialAxisPickPendingX: 0,
    radialAxisPickPendingY: 0,
    radialAxisPickPoints: [],
    radialAxisPickLeftButtonDown: false,
    radialAxisPickLeftDownClientX: 0,
    radialAxisPickLeftDownClientY: 0,
    radialAxisPickLeftDragBeyondThreshold: false,
    radialAxisPickGridPatchMesh: null,
    radialAxisPickZRayMesh: null,
    radialAxisPickPreviewSphere: null,
    radialAxisPickPathPreviewMesh: null,
    /** 拾取旋转轴时是否由工具自动收起了细节栏（完成后需恢复） */
    radialAxisPickAutoCollapsedToolDetails: false
  };
}

export const playgroundRadialAxisPickMethods = {
  /** 拾取自定义轴时收起工具细节栏，便于在视图中操作 */
  collapseToolDetailsForRadialAxisPick() {
    if (!this.toolDetailsCollapsed) {
      this.toolDetailsCollapsed = true;
      this.radialAxisPickAutoCollapsedToolDetails = true;
    } else {
      this.radialAxisPickAutoCollapsedToolDetails = false;
    }
  },

  restoreRadialAxisPickToolDetails() {
    if (this.radialAxisPickAutoCollapsedToolDetails) {
      this.toolDetailsCollapsed = false;
    }
    this.radialAxisPickAutoCollapsedToolDetails = false;
  },

  cancelRadialAxisPick(options = {}) {
    const { restoreToolDetails = true } = options;
    this.radialAxisPickActive = false;
    this.radialAxisPickSubStep = "plane";
    this.radialAxisPickPendingX = 0;
    this.radialAxisPickPendingY = 0;
    this.radialAxisPickPoints = [];
    this.radialAxisPickLeftButtonDown = false;
    this.radialAxisPickLeftDragBeyondThreshold = false;
    this.disposeRadialAxisPickVisuals();
    if (restoreToolDetails) {
      this.restoreRadialAxisPickToolDetails();
    }
  },

  startRadialAxisPick() {
    const meshes = this.getSelectedMeshes();
    if (!meshes.length) {
      this.showPlaygroundToast?.("请先选中要排列的形状。", "error");
      return;
    }
    this.cancelRadialAxisPick();
    this.radialAxisPickActive = true;
    this.collapseToolDetailsForRadialAxisPick();
    this.showPlaygroundToast?.("请拾取旋转轴：第 1 个端点（水平面选 XY，再沿竖线定高度）。", "info");
  },

  disposeRadialAxisPickVisuals() {
    const disposeMesh = (m) => {
      if (m && !m.isDisposed()) {
        m.dispose();
      }
    };
    disposeMesh(this.radialAxisPickGridPatchMesh);
    disposeMesh(this.radialAxisPickZRayMesh);
    disposeMesh(this.radialAxisPickPreviewSphere);
    disposeMesh(this.radialAxisPickPathPreviewMesh);
    this.radialAxisPickGridPatchMesh = null;
    this.radialAxisPickZRayMesh = null;
    this.radialAxisPickPreviewSphere = null;
    this.radialAxisPickPathPreviewMesh = null;
  },

  radialAxisPickBuildGridPatchLines(sx, sy, zPlane) {
    const lines = [];
    const step = CUSTOM_DRAW_GRID_STEP;
    const half = CUSTOM_DRAW_GRID_HALF_CELLS * step;
    for (let u = -half; u <= half; u += step) {
      lines.push([
        new Vector3(sx - half, sy + u, zPlane),
        new Vector3(sx + half, sy + u, zPlane)
      ]);
    }
    for (let u = -half; u <= half; u += step) {
      lines.push([
        new Vector3(sx + u, sy - half, zPlane),
        new Vector3(sx + u, sy + half, zPlane)
      ]);
    }
    return lines;
  },

  radialAxisPickEnsurePreviewSphere() {
    if (!this.scene) {
      return;
    }
    if (this.radialAxisPickPreviewSphere && !this.radialAxisPickPreviewSphere.isDisposed()) {
      return;
    }
    const mesh = MeshBuilder.CreateSphere(
      "__radial_axis_pick_preview__",
      { diameter: CUSTOM_DRAW_PREVIEW_SPHERE_DIAM, segments: 12 },
      this.scene
    );
    mesh.metadata = { ...(mesh.metadata || {}), isRadialAxisPickOverlay: true };
    mesh.isPickable = false;
    const mat = new StandardMaterial("radial-axis-pick-preview-mat", this.scene);
    mat.diffuseColor = new Color3(0.95, 0.72, 0.28);
    mat.alpha = 0.45;
    mat.disableDepthWrite = true;
    mesh.material = mat;
    this.radialAxisPickPreviewSphere = mesh;
  },

  radialAxisPickRebuildGridPatch(sx, sy) {
    if (!this.scene) {
      return;
    }
    const zp = CUSTOM_DRAW_PLANE_Z_EPS;
    const lines = this.radialAxisPickBuildGridPatchLines(sx, sy, zp);
    if (this.radialAxisPickGridPatchMesh && !this.radialAxisPickGridPatchMesh.isDisposed()) {
      this.radialAxisPickGridPatchMesh.dispose();
    }
    const mesh = CreateLineSystem(
      "__radial_axis_pick_grid__",
      { lines, useVertexAlpha: false },
      this.scene
    );
    mesh.color = new Color3(0.95, 0.72, 0.28);
    mesh.metadata = { ...(mesh.metadata || {}), isRadialAxisPickOverlay: true };
    mesh.isPickable = false;
    this.radialAxisPickGridPatchMesh = mesh;
  },

  radialAxisPickRebuildZAxisRay(x0, y0) {
    if (!this.scene || typeof this.customDrawBuildZAxisRayLines !== "function") {
      return;
    }
    const lines = this.customDrawBuildZAxisRayLines(x0, y0);
    if (this.radialAxisPickZRayMesh && !this.radialAxisPickZRayMesh.isDisposed()) {
      this.radialAxisPickZRayMesh.dispose();
    }
    const mesh = CreateLineSystem(
      "__radial_axis_pick_z_ray__",
      { lines, useVertexAlpha: false },
      this.scene
    );
    mesh.color = new Color3(0.85, 0.55, 0.2);
    mesh.metadata = { ...(mesh.metadata || {}), isRadialAxisPickOverlay: true };
    mesh.isPickable = false;
    this.radialAxisPickZRayMesh = mesh;
  },

  radialAxisPickRebuildPathPreview(planeSnapVec, heightPreviewVec) {
    if (!this.scene) {
      return;
    }
    const lines = [];
    const pts = this.radialAxisPickPoints;
    for (let i = 0; i < pts.length - 1; i += 1) {
      lines.push([pts[i].clone(), pts[i + 1].clone()]);
    }
    if (pts.length === 2) {
      lines.push([pts[0].clone(), pts[1].clone()]);
    }
    if (pts.length && this.radialAxisPickSubStep === "plane" && planeSnapVec) {
      const last = pts[pts.length - 1];
      lines.push([last.clone(), planeSnapVec.clone()]);
    } else if (pts.length && this.radialAxisPickSubStep === "height" && heightPreviewVec) {
      const last = pts[pts.length - 1];
      lines.push([last.clone(), heightPreviewVec.clone()]);
    }
    if (this.radialAxisPickPathPreviewMesh && !this.radialAxisPickPathPreviewMesh.isDisposed()) {
      this.radialAxisPickPathPreviewMesh.dispose();
    }
    if (!lines.length) {
      this.radialAxisPickPathPreviewMesh = null;
      return;
    }
    const mesh = CreateLineSystem(
      "__radial_axis_pick_path__",
      { lines, useVertexAlpha: true },
      this.scene
    );
    mesh.color = new Color3(0.95, 0.72, 0.28);
    mesh.alpha = 0.65;
    mesh.metadata = { ...(mesh.metadata || {}), isRadialAxisPickOverlay: true };
    mesh.isPickable = false;
    this.radialAxisPickPathPreviewMesh = mesh;
  },

  updateRadialAxisPickFromPointerMove() {
    if (!this.radialAxisPickActive || !this.scene || !this.camera) {
      return;
    }
    const ray = this.scene.createPickingRay(
      this.scene.pointerX,
      this.scene.pointerY,
      Matrix.IdentityReadOnly,
      this.camera
    );
    const zWork = 0;
    const hit = this.customDrawIntersectRayWithZPlane(ray, zWork);
    this.radialAxisPickEnsurePreviewSphere();
    if (!hit) {
      if (this.radialAxisPickPreviewSphere) {
        this.radialAxisPickPreviewSphere.isVisible = false;
      }
      if (this.radialAxisPickGridPatchMesh) {
        this.radialAxisPickGridPatchMesh.isVisible = false;
      }
      this.radialAxisPickRebuildPathPreview(null, null);
      return;
    }
    const snapped = this.customDrawSnapXYOnZPlane(hit, zWork);
    if (this.radialAxisPickSubStep === "plane") {
      this.radialAxisPickRebuildGridPatch(snapped.x, snapped.y);
      const zVis = Math.max(CUSTOM_DRAW_PREVIEW_SPHERE_DIAM * 0.55, CUSTOM_DRAW_PLANE_Z_EPS);
      this.radialAxisPickPreviewSphere.position.set(snapped.x, snapped.y, zVis);
      this.radialAxisPickPreviewSphere.isVisible = true;
      this.radialAxisPickRebuildPathPreview(new Vector3(snapped.x, snapped.y, zVis), null);
      return;
    }
    const zRaw = this.customDrawClosestWorldZOnZAxisLine(
      ray,
      this.radialAxisPickPendingX,
      this.radialAxisPickPendingY
    );
    if (zRaw === null || !Number.isFinite(zRaw)) {
      this.radialAxisPickPreviewSphere.isVisible = false;
      this.radialAxisPickRebuildPathPreview(null, null);
      return;
    }
    const zSnap = this.customDrawSnapZ(zRaw);
    this.radialAxisPickPreviewSphere.position.set(
      this.radialAxisPickPendingX,
      this.radialAxisPickPendingY,
      zSnap
    );
    this.radialAxisPickPreviewSphere.isVisible = true;
    this.radialAxisPickRebuildGridPatch(this.radialAxisPickPendingX, this.radialAxisPickPendingY);
    this.radialAxisPickRebuildPathPreview(
      null,
      new Vector3(this.radialAxisPickPendingX, this.radialAxisPickPendingY, zSnap)
    );
  },

  onRadialAxisPickPointerDown(pointerInfo) {
    const evt = pointerInfo.event;
    if (!evt || evt.button !== 0) {
      return;
    }
    this.radialAxisPickLeftButtonDown = true;
    this.radialAxisPickLeftDragBeyondThreshold = false;
    this.radialAxisPickLeftDownClientX = evt.clientX;
    this.radialAxisPickLeftDownClientY = evt.clientY;
  },

  onRadialAxisPickPointerUp(pointerInfo) {
    const evt = pointerInfo.event;
    if (!evt || evt.button !== 0 || !this.radialAxisPickLeftButtonDown) {
      return;
    }
    this.radialAxisPickLeftButtonDown = false;
    const suppressCommit = this.radialAxisPickLeftDragBeyondThreshold;
    this.radialAxisPickLeftDragBeyondThreshold = false;
    if (suppressCommit) {
      this.updateRadialAxisPickFromPointerMove();
      return;
    }
    if (!this.scene || !this.camera) {
      return;
    }
    const ray = this.scene.createPickingRay(
      this.scene.pointerX,
      this.scene.pointerY,
      Matrix.IdentityReadOnly,
      this.camera
    );
    if (this.radialAxisPickSubStep === "plane") {
      const hit = this.customDrawIntersectRayWithZPlane(ray, 0);
      if (!hit) {
        this.updateRadialAxisPickFromPointerMove();
        return;
      }
      const snapped = this.customDrawSnapXYOnZPlane(hit, 0);
      this.radialAxisPickPendingX = snapped.x;
      this.radialAxisPickPendingY = snapped.y;
      this.radialAxisPickSubStep = "height";
      this.radialAxisPickRebuildZAxisRay(snapped.x, snapped.y);
      const pointIdx = this.radialAxisPickPoints.length;
      this.showPlaygroundToast?.(
        pointIdx === 0
          ? "第 1 点：沿竖线确定高度；之后拾取第 2 个端点。"
          : "第 2 点：沿竖线确定高度。",
        "info"
      );
      this.updateRadialAxisPickFromPointerMove();
      return;
    }
    const zRaw = this.customDrawClosestWorldZOnZAxisLine(
      ray,
      this.radialAxisPickPendingX,
      this.radialAxisPickPendingY
    );
    if (zRaw === null || !Number.isFinite(zRaw)) {
      this.updateRadialAxisPickFromPointerMove();
      return;
    }
    const zSnap = this.customDrawSnapZ(zRaw);
    this.radialAxisPickPoints.push(
      new Vector3(this.radialAxisPickPendingX, this.radialAxisPickPendingY, zSnap)
    );
    this.radialAxisPickSubStep = "plane";
    if (this.radialAxisPickZRayMesh && !this.radialAxisPickZRayMesh.isDisposed()) {
      this.radialAxisPickZRayMesh.dispose();
      this.radialAxisPickZRayMesh = null;
    }
    if (this.radialAxisPickPoints.length < 2) {
      this.updateRadialAxisPickFromPointerMove();
      return;
    }
    const axisDef = buildCustomAxisFromPoints(
      this.radialAxisPickPoints[0],
      this.radialAxisPickPoints[1]
    );
    this.cancelRadialAxisPick({ restoreToolDetails: false });
    if (!axisDef) {
      this.restoreRadialAxisPickToolDetails();
      this.showPlaygroundToast?.("两个端点过近，无法确定旋转轴。", "error");
      return;
    }
    this.executeRadialArrayWithCustomAxis(axisDef);
  }
};
