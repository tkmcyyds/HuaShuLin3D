/**
 * Playground 拉伸 Gizmo
 * 路径: frontend/src/composables/playground/useScaleGizmo.js
 */
import {
  MeshBuilder,
  StandardMaterial,
  Color3,
  TransformNode,
  Vector3
} from "@babylonjs/core";

export function playgroundScaleGizmoData() {
  return {
    scaleGizmoRoot: null,
    scaleAxisMap: {},
    scaleAxisMaterials: {},
    hoveredScaleAxis: null,
    scaleDragState: null
  };
}

export const playgroundScaleGizmoMethods = {
    ensureScaleGizmo() {
      if (!this.scene || this.scaleGizmoRoot) {
        return;
      }
      const root = new Mesh("scale-gizmo-root", this.scene);
      root.isPickable = false;
      root.metadata = { isTransformGizmo: true, kind: "scale" };
      root.setEnabled(false);
      const defs = [
        { key: "x", dir: new Vector3(1, 0, 0), color: new Color3(1, 0.2, 0.2) },
        { key: "y", dir: new Vector3(0, 1, 0), color: new Color3(0.15, 0.78, 0.35) },
        { key: "z", dir: new Vector3(0, 0, 1), color: new Color3(0.2, 0.45, 1) }
      ];
      defs.forEach(({ key, dir, color }) => {
        const mat = new StandardMaterial(`scale-mat-${key}`, this.scene);
        mat.diffuseColor = color;
        mat.emissiveColor = color.scale(0.7);
        this.scaleAxisMaterials[key] = mat;
        const shaft = MeshBuilder.CreateCylinder(
          `scale-shaft-${key}`,
          { height: 1.1, diameter: 0.06 },
          this.scene
        );
        shaft.parent = root;
        shaft.position = dir.scale(0.55);
        shaft.material = mat;
        shaft.isPickable = true;
        shaft.metadata = { isTransformGizmo: true, kind: "scale", axis: key };
        if (key === "x") {
          shaft.rotation.z = Math.PI / 2;
        } else if (key === "z") {
          shaft.rotation.x = Math.PI / 2;
        }
        const knob = MeshBuilder.CreateBox(
          `scale-knob-${key}`,
          { size: 0.28 },
          this.scene
        );
        knob.parent = root;
        knob.position = dir.scale(1.15);
        knob.material = mat;
        knob.isPickable = true;
        knob.metadata = { isTransformGizmo: true, kind: "scale", axis: key };
        this.scaleAxisMap[key] = [shaft, knob];
      });
      this.scaleGizmoRoot = root;
    },
    updateScaleGizmo() {
      this.ensureScaleGizmo();
      if (!this.scaleGizmoRoot) {
        return;
      }
      const shouldShow = this.activeToolId === "scale" && this.hasSelection;
      this.scaleGizmoRoot.setEnabled(shouldShow);
      if (!shouldShow) {
        this.hoveredScaleAxis = null;
        this.refreshScaleAxisColors();
        return;
      }
      const anchor = this.getGizmoAnchorPosition();
      if (!anchor) {
        this.scaleGizmoRoot.setEnabled(false);
        return;
      }
      const scale = this.getGizmoScaleFactor(anchor);
      this.scaleGizmoRoot.position.copyFrom(anchor);
      this.scaleGizmoRoot.scaling.set(scale, scale, scale);
    },
    refreshScaleAxisColors() {
      const base = {
        x: new Color3(1, 0.2, 0.2),
        y: new Color3(0.15, 0.78, 0.35),
        z: new Color3(0.2, 0.45, 1)
      };
      ["x", "y", "z"].forEach((axis) => {
        const mat = this.scaleAxisMaterials[axis];
        if (!mat) {
          return;
        }
        const c = base[axis];
        const hovered = this.hoveredScaleAxis === axis;
        mat.diffuseColor = hovered ? c.scale(1.2) : c;
        mat.emissiveColor = hovered ? c.scale(1.2) : c.scale(0.7);
      });
    },
    applyScaleDrag(pointerEvent) {
      if (!this.scaleDragState) {
        return;
      }
      const evt = pointerEvent?.event;
      const delta = ((evt?.movementX ?? 0) + (evt?.movementY ?? 0)) * 0.01;
      if (!delta) {
        return;
      }
      const axis = this.scaleDragState.axis;
      const factor = 1 + delta;
      if (Math.abs(factor - 1) < 1e-9) {
        return;
      }
      this.scaleDragState.targets.forEach((t) => {
        const { mesh, baseScale } = t;
        if (axis === "x") {
          t.cum.x *= factor;
          const minCum = 0.05 / Math.max(baseScale.x, 1e-6);
          t.cum.x = Math.max(minCum, t.cum.x);
        } else if (axis === "y") {
          t.cum.y *= factor;
          const minCum = 0.05 / Math.max(baseScale.y, 1e-6);
          t.cum.y = Math.max(minCum, t.cum.y);
        } else {
          t.cum.z *= factor;
          const minCum = 0.05 / Math.max(baseScale.z, 1e-6);
          t.cum.z = Math.max(minCum, t.cum.z);
        }
        mesh.scaling = new Vector3(
          baseScale.x * t.cum.x,
          baseScale.y * t.cum.y,
          baseScale.z * t.cum.z
        );
      });
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
      this.bumpAdjustPanelRevision();
    },
    stopScaleDrag() {
      this.scaleDragState = null;
      this.bumpAdjustPanelRevision();
      if (
        this.camera &&
        this.$refs.renderCanvas &&
        !this.isDragSelecting &&
        !this.translateDragState &&
        !this.rotateDragState &&
        !this.lightDragState &&
        this.activeToolId !== "custom-draw"
      ) {
        this.camera.attachControl(this.$refs.renderCanvas, true);
      }
    },
};
