/**
 * Playground 各变换 Gizmo 共用数学与定位
 * 路径: frontend/src/composables/playground/useGizmoShared.js
 */
import { Vector3 } from "@babylonjs/core";

export const playgroundGizmoSharedMethods = {
    getGizmoAnchorPosition() {
      const bounds = this.getSelectionWorldBounds();
      if (!bounds) {
        return null;
      }
      return new Vector3(bounds.max.x, bounds.max.y, bounds.max.z);
    },
    getRotateGizmoAnchorPosition() {
      const bounds = this.getSelectionWorldBounds();
      if (!bounds) {
        return null;
      }
      return bounds.center.clone();
    },
    getGizmoScaleFactor(anchor) {
      if (!this.camera || !this.engine || !anchor) {
        return 1;
      }
      const h = this.engine.getRenderHeight();
      if (!h) {
        return 1;
      }
      const dist = Vector3.Distance(this.camera.globalPosition, anchor);
      const fov = this.camera.fov || 0.8;
      const worldPerPixel = (2 * Math.tan(fov / 2) * Math.max(dist, 0.1)) / h;
      return Math.max(worldPerPixel * 90, 0.35) * (2 / 3);
    },
    updateActiveGizmoTransform() {
      this.updateLightGizmo();
      if (!this.hasSelection) {
        return;
      }
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
    },
    pickGizmoAxisAtPointer(x, y, kind) {
      if (!this.scene || !this.camera || !kind) {
        return null;
      }
      const predicate = (m) =>
        !!m &&
        !m.isDisposed() &&
        typeof m.isEnabled === "function" &&
        m.isEnabled() &&
        m.isPickable &&
        m.metadata?.kind === kind;
      const hits = this.scene.multiPick(x, y, predicate, this.camera);
      if (!hits?.length) {
        return null;
      }
      const sorted = hits
        .filter((h) => h?.hit && h.pickedMesh)
        .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
      return sorted[0]?.pickedMesh?.metadata?.axis ?? null;
    },
    getAxisVector(axis) {
      if (axis === "x") {
        return new Vector3(1, 0, 0);
      }
      if (axis === "y") {
        return new Vector3(0, 1, 0);
      }
      return new Vector3(0, 0, 1);
    },
    rayPlaneIntersection(ray, planePoint, planeNormal) {
      const denom = Vector3.Dot(planeNormal, ray.direction);
      if (Math.abs(denom) < 1e-6) {
        return null;
      }
      const delta = planePoint.subtract(ray.origin);
      const t = Vector3.Dot(delta, planeNormal) / denom;
      if (t < 0) {
        return null;
      }
      return ray.origin.add(ray.direction.scale(t));
    },
};
