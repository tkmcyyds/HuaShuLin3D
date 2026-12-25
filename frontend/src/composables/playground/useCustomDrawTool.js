/**
 * Playground 自定义形状绘制工具
 * 路径: frontend/src/composables/playground/useCustomDrawTool.js
 */
import { Mesh, MeshBuilder, Vector3, Color3 } from "@babylonjs/core";
import { CreateLineSystem } from "@babylonjs/core/Meshes/Builders/linesBuilder";
import {
  CUSTOM_DRAW_GRID_STEP,
  CUSTOM_DRAW_Z_AXIS_STEP,
  CUSTOM_DRAW_GRID_HALF_CELLS,
  CUSTOM_DRAW_Z_RAY_MIN,
  CUSTOM_DRAW_Z_RAY_MAX,
  CUSTOM_DRAW_TICK_HALF,
  CUSTOM_DRAW_PREVIEW_SPHERE_DIAM,
  CUSTOM_DRAW_PLANE_Z_EPS,
  CUSTOM_DRAW_CLICK_DRAG_THRESHOLD_SQ,
  CUSTOM_SOLID_COPLANAR_TOLERANCE
} from "../../constants/playgroundConstants.js";
import { FILL_TYPE_SOLID, DEFAULT_FILL_OPACITY } from "../../constants/shapeFillTypes.js";
import { customSolidBuildMultiFaceMesh } from "../../utils/customSolidMesh.js";
import { createOperationMeta, OPERATION_TYPE_LABELS } from "../../utils/shapeOperationHistory.js";

export function playgroundCustomDrawData() {
  return {
    customDrawSubStep: "plane",
    customDrawVertices: [],
    customDrawUndoStack: [],
    customDrawRedoStack: [],
    customDrawPendingX: 0,
    customDrawPendingY: 0,
    customDrawGridPatchMesh: null,
    customDrawZRayMesh: null,
    customDrawPreviewSphere: null,
    customDrawPathPreviewMesh: null,
    customDrawLeftButtonDown: false,
    customDrawLeftDownClientX: 0,
    customDrawLeftDownClientY: 0,
    customDrawLeftDragBeyondThreshold: false
  };
}

export function playgroundCustomDrawBeforeUnmount() {
  this.disposeCustomDrawVisuals();
}

export const playgroundCustomDrawMethods = {
    resetCustomDrawSession() {
      this.customDrawSubStep = "plane";
      this.customDrawVertices = [];
      this.customDrawPendingX = 0;
      this.customDrawPendingY = 0;
      this.customDrawLeftButtonDown = false;
      this.customDrawLeftDragBeyondThreshold = false;
    },
    disposeCustomDrawVisuals() {
      const disposeMesh = (m) => {
        if (m && !m.isDisposed()) {
          m.dispose();
        }
      };
      disposeMesh(this.customDrawGridPatchMesh);
      disposeMesh(this.customDrawZRayMesh);
      disposeMesh(this.customDrawPreviewSphere);
      disposeMesh(this.customDrawPathPreviewMesh);
      this.customDrawGridPatchMesh = null;
      this.customDrawZRayMesh = null;
      this.customDrawPreviewSphere = null;
      this.customDrawPathPreviewMesh = null;
    },
    clearCustomDrawInProgress() {
      this.disposeCustomDrawVisuals();
      this.resetCustomDrawSession();
    },
    customDrawIntersectRayWithZPlane(ray, zPlane) {
      const dz = ray.direction.z;
      if (Math.abs(dz) < 1e-8) {
        return null;
      }
      const t = (zPlane - ray.origin.z) / dz;
      if (!Number.isFinite(t) || t < 0) {
        return null;
      }
      const x = ray.origin.x + t * ray.direction.x;
      const y = ray.origin.y + t * ray.direction.y;
      return new Vector3(x, y, zPlane);
    },
    customDrawSnapXYOnZPlane(pt, zPlane) {
      const step = CUSTOM_DRAW_GRID_STEP;
      return new Vector3(
        Math.round(pt.x / step) * step,
        Math.round(pt.y / step) * step,
        zPlane
      );
    },
    customDrawSnapZ(z) {
      const step = CUSTOM_DRAW_Z_AXIS_STEP;
      return Math.round(z / step) * step;
    },
    customDrawClosestWorldZOnZAxisLine(ray, x0, y0) {
      const o = ray.origin;
      const d = ray.direction.clone().normalize();
      const p0 = new Vector3(x0, y0, 0);
      const ez = new Vector3(0, 0, 1);
      const w0 = o.clone().subtract(p0);
      const a = Vector3.Dot(d, d);
      const b = Vector3.Dot(d, ez);
      const c = Vector3.Dot(ez, ez);
      const dM = Vector3.Dot(d, w0);
      const eM = Vector3.Dot(ez, w0);
      const denom = a * c - b * b;
      let tc;
      if (Math.abs(denom) < 1e-10) {
        tc = eM / Math.max(c, 1e-10);
      } else {
        tc = (a * eM - b * dM) / denom;
      }
      if (!Number.isFinite(tc)) {
        return null;
      }
      return tc;
    },
    customDrawBuildGridPatchLines(sx, sy, zPlane) {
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
    customDrawBuildZAxisRayLines(x0, y0) {
      const lines = [];
      const z0 = CUSTOM_DRAW_Z_RAY_MIN;
      const z1 = CUSTOM_DRAW_Z_RAY_MAX;
      lines.push([new Vector3(x0, y0, z0), new Vector3(x0, y0, z1)]);
      const tick = CUSTOM_DRAW_TICK_HALF;
      const step = CUSTOM_DRAW_Z_AXIS_STEP;
      const k0 = Math.ceil(z0 / step);
      const k1 = Math.floor(z1 / step);
      for (let k = k0; k <= k1; k++) {
        const z = k * step;
        lines.push([
          new Vector3(x0 - tick, y0, z),
          new Vector3(x0 + tick, y0, z)
        ]);
        lines.push([
          new Vector3(x0, y0 - tick, z),
          new Vector3(x0, y0 + tick, z)
        ]);
      }
      return lines;
    },
    customDrawEnsurePreviewSphere() {
      if (!this.scene) {
        return;
      }
      if (this.customDrawPreviewSphere && !this.customDrawPreviewSphere.isDisposed()) {
        return;
      }
      const mesh = MeshBuilder.CreateSphere(
        "__custom_draw_preview_sphere__",
        { diameter: CUSTOM_DRAW_PREVIEW_SPHERE_DIAM, segments: 12 },
        this.scene
      );
      mesh.metadata = { ...(mesh.metadata || {}), isCustomDrawOverlay: true };
      mesh.isPickable = false;
      const mat = new StandardMaterial("custom-draw-preview-sphere-mat", this.scene);
      mat.diffuseColor = new Color3(0.55, 0.58, 0.62);
      mat.alpha = 0.42;
      mat.disableDepthWrite = true;
      mesh.material = mat;
      this.customDrawPreviewSphere = mesh;
    },
    customDrawRebuildGridPatch(sx, sy) {
      if (!this.scene) {
        return;
      }
      const zp = CUSTOM_DRAW_PLANE_Z_EPS;
      const lines = this.customDrawBuildGridPatchLines(sx, sy, zp);
      if (this.customDrawGridPatchMesh && !this.customDrawGridPatchMesh.isDisposed()) {
        this.customDrawGridPatchMesh.dispose();
      }
      const mesh = CreateLineSystem(
        "__custom_draw_grid_patch__",
        { lines, useVertexAlpha: false },
        this.scene
      );
      mesh.color = new Color3(0.42, 0.55, 0.78);
      mesh.metadata = { ...(mesh.metadata || {}), isCustomDrawOverlay: true };
      mesh.isPickable = false;
      this.customDrawGridPatchMesh = mesh;
    },
    customDrawRebuildZAxisRay(x0, y0) {
      if (!this.scene) {
        return;
      }
      const lines = this.customDrawBuildZAxisRayLines(x0, y0);
      if (this.customDrawZRayMesh && !this.customDrawZRayMesh.isDisposed()) {
        this.customDrawZRayMesh.dispose();
      }
      const mesh = CreateLineSystem(
        "__custom_draw_z_ray__",
        { lines, useVertexAlpha: false },
        this.scene
      );
      mesh.color = new Color3(0.35, 0.38, 0.45);
      mesh.metadata = { ...(mesh.metadata || {}), isCustomDrawOverlay: true };
      mesh.isPickable = false;
      this.customDrawZRayMesh = mesh;
    },
    customDrawRebuildPathPreview(planeSnapVec, heightPreviewVec) {
      if (!this.scene) {
        return;
      }
      const lines = [];
      const verts = this.customDrawVertices;
      for (let i = 0; i < verts.length - 1; i++) {
        lines.push([verts[i].clone(), verts[i + 1].clone()]);
      }
      if (verts.length && this.customDrawSubStep === "plane" && planeSnapVec) {
        const last = verts[verts.length - 1];
        lines.push([last.clone(), planeSnapVec.clone()]);
      } else if (verts.length && this.customDrawSubStep === "height" && heightPreviewVec) {
        const last = verts[verts.length - 1];
        lines.push([last.clone(), heightPreviewVec.clone()]);
      }
      if (this.customDrawPathPreviewMesh && !this.customDrawPathPreviewMesh.isDisposed()) {
        this.customDrawPathPreviewMesh.dispose();
      }
      if (!lines.length) {
        this.customDrawPathPreviewMesh = null;
        return;
      }
      const mesh = CreateLineSystem(
        "__custom_draw_path_preview__",
        { lines, useVertexAlpha: true },
        this.scene
      );
      mesh.color = new Color3(0.28, 0.72, 0.95);
      mesh.alpha = 0.55;
      mesh.metadata = { ...(mesh.metadata || {}), isCustomDrawOverlay: true };
      mesh.isPickable = false;
      this.customDrawPathPreviewMesh = mesh;
    },
    updateCustomDrawFromPointerMove() {
      if (!this.scene || !this.camera || this.activeToolId !== "custom-draw") {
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
      this.customDrawEnsurePreviewSphere();
      if (!hit) {
        if (this.customDrawPreviewSphere) {
          this.customDrawPreviewSphere.isVisible = false;
        }
        if (this.customDrawGridPatchMesh) {
          this.customDrawGridPatchMesh.isVisible = false;
        }
        this.customDrawRebuildPathPreview(null, null);
        return;
      }
      const snapped = this.customDrawSnapXYOnZPlane(hit, zWork);
      if (this.customDrawSubStep === "plane") {
        this.customDrawRebuildGridPatch(snapped.x, snapped.y);
        const zVis = Math.max(CUSTOM_DRAW_PREVIEW_SPHERE_DIAM * 0.55, CUSTOM_DRAW_PLANE_Z_EPS);
        this.customDrawPreviewSphere.position.set(snapped.x, snapped.y, zVis);
        this.customDrawPreviewSphere.isVisible = true;
        this.customDrawRebuildPathPreview(
          new Vector3(snapped.x, snapped.y, zVis),
          null
        );
      } else {
        const zRaw = this.customDrawClosestWorldZOnZAxisLine(
          ray,
          this.customDrawPendingX,
          this.customDrawPendingY
        );
        if (zRaw === null || !Number.isFinite(zRaw)) {
          this.customDrawPreviewSphere.isVisible = false;
          this.customDrawRebuildPathPreview(null, null);
          return;
        }
        const zSnap = this.customDrawSnapZ(zRaw);
        this.customDrawPreviewSphere.position.set(
          this.customDrawPendingX,
          this.customDrawPendingY,
          zSnap
        );
        this.customDrawPreviewSphere.isVisible = true;
        this.customDrawRebuildGridPatch(this.customDrawPendingX, this.customDrawPendingY);
        this.customDrawRebuildPathPreview(
          null,
          new Vector3(this.customDrawPendingX, this.customDrawPendingY, zSnap)
        );
      }
    },
    onCustomDrawLeftPointerDown(pointerInfo) {
      const evt = pointerInfo.event;
      if (!evt || evt.button !== 0) {
        return;
      }
      this.customDrawLeftButtonDown = true;
      this.customDrawLeftDragBeyondThreshold = false;
      this.customDrawLeftDownClientX = evt.clientX;
      this.customDrawLeftDownClientY = evt.clientY;
    },
    onCustomDrawLeftPointerUp(pointerInfo) {
      const evt = pointerInfo.event;
      if (!evt || evt.button !== 0) {
        return;
      }
      if (!this.customDrawLeftButtonDown) {
        return;
      }
      this.customDrawLeftButtonDown = false;
      const suppressCommit = this.customDrawLeftDragBeyondThreshold;
      this.customDrawLeftDragBeyondThreshold = false;
      if (suppressCommit) {
        this.updateCustomDrawFromPointerMove();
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
      if (this.customDrawSubStep === "plane") {
        const hit = this.customDrawIntersectRayWithZPlane(ray, 0);
        if (!hit) {
          this.updateCustomDrawFromPointerMove();
          return;
        }
        const snapped = this.customDrawSnapXYOnZPlane(hit, 0);
        this.customDrawPendingX = snapped.x;
        this.customDrawPendingY = snapped.y;
        this.customDrawSubStep = "height";
        this.customDrawRebuildZAxisRay(snapped.x, snapped.y);
        this.updateCustomDrawFromPointerMove();
        return;
      }
      const zRaw = this.customDrawClosestWorldZOnZAxisLine(
        ray,
        this.customDrawPendingX,
        this.customDrawPendingY
      );
      if (zRaw === null || !Number.isFinite(zRaw)) {
        this.updateCustomDrawFromPointerMove();
        return;
      }
      const zSnap = this.customDrawSnapZ(zRaw);
      this.customDrawVertices.push(
        new Vector3(this.customDrawPendingX, this.customDrawPendingY, zSnap)
      );
      this.customDrawSubStep = "plane";
      if (this.customDrawZRayMesh && !this.customDrawZRayMesh.isDisposed()) {
        this.customDrawZRayMesh.dispose();
        this.customDrawZRayMesh = null;
      }
      this.updateCustomDrawFromPointerMove();
    },
    finalizeCustomDrawPolygon() {
      if (
        !this.scene ||
        this.activeToolId !== "custom-draw" ||
        this.customDrawSubStep !== "plane"
      ) {
        return;
      }
      if (this.customDrawVertices.length < 3) {
        return;
      }
      this.pushGlobalUndoBeforeMutation?.(
        createOperationMeta("customDraw", OPERATION_TYPE_LABELS.customDraw, { scope: "shape" })
      );
      const verts = this.customDrawVertices.map((v) => v.clone());
      const idx = this.meshIndex;
      const name = `shape-custom-${idx}`;
      const colorHex =
        typeof this.shapeForm?.color === "string" && this.shapeForm.color.startsWith("#")
          ? this.shapeForm.color
          : "#64748b";

      let mesh = customSolidBuildMultiFaceMesh(
        this.scene,
        name,
        verts,
        CUSTOM_SOLID_COPLANAR_TOLERANCE
      );

      if (mesh) {
        mesh.isPickable = true;
        mesh.metadata = {
          ...(mesh.metadata || {}),
          shapeSpec: {
            kind: "customMultiFaceSolid",
            color: colorHex,
            fillType: FILL_TYPE_SOLID,
            fillOpacity: DEFAULT_FILL_OPACITY,
            coplanarTolerance: CUSTOM_SOLID_COPLANAR_TOLERANCE,
            points: verts.map((p) => ({ x: p.x, y: p.y, z: p.z }))
          }
        };
        this.applyShapeFillFromSpec?.(mesh, mesh.metadata.shapeSpec, { doubleSided: true });
      } else {
        window.alert(
          "未能从共面顶点组生成三角面（顶点过少、严重共线或数值退化），已改为仅创建线框闭合。"
        );
        const lines = [];
        for (let i = 0; i < verts.length; i++) {
          lines.push([
            verts[i].clone(),
            verts[(i + 1) % verts.length].clone()
          ]);
        }
        mesh = CreateLineSystem(
          name,
          { lines, useVertexAlpha: true },
          this.scene
        );
        mesh.color = new Color3(0.32, 0.38, 0.48);
        mesh.alpha = 0.95;
        mesh.isPickable = true;
        mesh.metadata = {
          ...(mesh.metadata || {}),
          shapeSpec: {
            kind: "customPolyline",
            points: verts.map((p) => ({ x: p.x, y: p.y, z: p.z }))
          }
        };
      }

      this.meshIndex += 1;
      this.clearCustomDrawInProgress();
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
    },
};
