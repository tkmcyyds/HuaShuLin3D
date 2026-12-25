/**
 * Playground 平移 Gizmo
 * 路径: frontend/src/composables/playground/useTranslateGizmo.js
 */
import {
  MeshBuilder,
  StandardMaterial,
  Color3,
  TransformNode,
  Vector3,
  Engine
} from "@babylonjs/core";

export function playgroundTranslateGizmoData() {
  return {
    translateGizmoRoot: null,
    translateAxisMap: {},
    translateAxisMaterials: {},
    hoveredTranslateAxis: null,
    translateDragState: null
  };
}

export const playgroundTranslateGizmoMethods = {
    ensureTranslateGizmo() {
      if (!this.scene || this.translateGizmoRoot) {
        return;
      }
      const root = new Mesh("translate-gizmo-root", this.scene);
      root.isPickable = false;
      root.metadata = { isTranslateGizmo: true, isTransformGizmo: true, kind: "translate" };
      root.setEnabled(false);
      root.renderingGroupId = 2;

      const axisDefs = [
        { key: "x", dir: new Vector3(1, 0, 0), color: new Color3(1, 0.2, 0.2) },
        { key: "y", dir: new Vector3(0, 1, 0), color: new Color3(0.15, 0.78, 0.35) },
        { key: "z", dir: new Vector3(0, 0, 1), color: new Color3(0.2, 0.45, 1) }
      ];

      axisDefs.forEach(({ key, dir, color }) => {
        const mat = new StandardMaterial(`translate-mat-${key}`, this.scene);
        mat.diffuseColor = color;
        mat.emissiveColor = color.scale(0.7);
        mat.depthFunction = Engine.ALWAYS;
        mat.disableDepthWrite = true;
        this.translateAxisMaterials[key] = mat;

        const shaft = MeshBuilder.CreateCylinder(
          `translate-shaft-${key}`,
          { height: 1.2, diameter: 0.08 },
          this.scene
        );
        shaft.parent = root;
        shaft.position = dir.scale(0.6);
        shaft.material = mat;
        shaft.isPickable = true;
        shaft.renderingGroupId = 2;
        shaft.metadata = {
          isTranslateGizmo: true,
          isTransformGizmo: true,
          kind: "translate",
          axis: key
        };
        if (key === "x") {
          shaft.rotation.z = Math.PI / 2;
        } else if (key === "z") {
          shaft.rotation.x = Math.PI / 2;
        }

        const tip = MeshBuilder.CreateCylinder(
          `translate-tip-${key}`,
          { height: 0.2, diameterTop: 0, diameterBottom: 0.24, tessellation: 16 },
          this.scene
        );
        tip.parent = root;
        tip.position = dir.scale(1.25);
        tip.material = mat;
        tip.isPickable = true;
        tip.renderingGroupId = 2;
        tip.metadata = {
          isTranslateGizmo: true,
          isTransformGizmo: true,
          kind: "translate",
          axis: key
        };
        if (key === "x") {
          tip.rotation.z = -Math.PI / 2;
        } else if (key === "z") {
          tip.rotation.x = Math.PI / 2;
        }

        this.translateAxisMap[key] = [shaft, tip];
      });

      this.translateGizmoRoot = root;
    },
    setTranslateGizmoVisible(visible) {
      if (!this.translateGizmoRoot) {
        return;
      }
      this.translateGizmoRoot.setEnabled(visible);
      if (!visible) {
        this.hoveredTranslateAxis = null;
        this.refreshTranslateAxisColors();
      }
    },
    refreshTranslateAxisColors() {
      if (!this.translateAxisMaterials) {
        return;
      }
      const base = {
        x: new Color3(1, 0.2, 0.2),
        y: new Color3(0.15, 0.78, 0.35),
        z: new Color3(0.2, 0.45, 1)
      };
      ["x", "y", "z"].forEach((axis) => {
        const mat = this.translateAxisMaterials[axis];
        if (!mat) {
          return;
        }
        const c = base[axis];
        const isHovered = this.hoveredTranslateAxis === axis;
        mat.diffuseColor = isHovered ? c.scale(1.2) : c;
        mat.emissiveColor = isHovered ? c.scale(1.2) : c.scale(0.7);
      });
    },
    updateTranslateGizmo() {
      this.ensureTranslateGizmo();
      if (!this.translateGizmoRoot) {
        return;
      }
      const shouldShow = this.activeToolId === "translate" && this.hasSelection;
      this.setTranslateGizmoVisible(shouldShow);
      if (!shouldShow) {
        return;
      }
      const anchor = this.getGizmoAnchorPosition();
      if (!anchor) {
        this.setTranslateGizmoVisible(false);
        return;
      }
      const scale = this.getGizmoScaleFactor(anchor);
      this.translateGizmoRoot.position.copyFrom(anchor);
      this.translateGizmoRoot.scaling.set(scale, scale, scale);
    },
    buildTranslateDragState(axis) {
      if (!this.scene || !this.camera || !this.translateGizmoRoot) {
        return null;
      }
      const axisVector = this.getAxisVector(axis);
      const pivot = this.translateGizmoRoot.position.clone();
      const camForward = this.camera.getForwardRay().direction.normalize();
      let planeNormal = Vector3.Cross(axisVector, camForward);
      if (planeNormal.lengthSquared() < 1e-6) {
        planeNormal = Vector3.Cross(axisVector, new Vector3(0, 1, 0));
      }
      if (planeNormal.lengthSquared() < 1e-6) {
        planeNormal = Vector3.Cross(axisVector, new Vector3(1, 0, 0));
      }
      planeNormal = Vector3.Cross(planeNormal, axisVector).normalize();
      if (planeNormal.lengthSquared() < 1e-6) {
        return null;
      }
      const ray = this.scene.createPickingRay(
        this.scene.pointerX,
        this.scene.pointerY,
        Matrix.IdentityReadOnly,
        this.camera
      );
      const firstPoint = this.rayPlaneIntersection(ray, pivot, planeNormal);
      if (!firstPoint) {
        return null;
      }
      const startScalar = Vector3.Dot(firstPoint.subtract(pivot), axisVector);
      const targets = this.getSelectedMeshes().map((mesh) => ({
        mesh,
        startPos: mesh.position.clone()
      }));
      return {
        axis,
        axisVector,
        planePoint: pivot,
        planeNormal,
        startScalar,
        targets
      };
    },
    applyTranslateDrag() {
      if (!this.translateDragState || !this.scene || !this.camera) {
        return;
      }
      const state = this.translateDragState;
      const ray = this.scene.createPickingRay(
        this.scene.pointerX,
        this.scene.pointerY,
        Matrix.IdentityReadOnly,
        this.camera
      );
      const point = this.rayPlaneIntersection(ray, state.planePoint, state.planeNormal);
      if (!point) {
        return;
      }
      const scalar =
        Vector3.Dot(point.subtract(state.planePoint), state.axisVector) -
        state.startScalar;
      state.targets.forEach(({ mesh, startPos }) => {
        mesh.position = startPos.add(state.axisVector.scale(scalar));
      });
      this.updateTranslateGizmo();
      this.bumpAdjustPanelRevision();
    },
    stopTranslateDrag() {
      this.translateDragState = null;
      this.bumpAdjustPanelRevision();
      if (
        this.camera &&
        this.$refs.renderCanvas &&
        !this.isDragSelecting &&
        this.activeToolId !== "custom-draw"
      ) {
        this.camera.attachControl(this.$refs.renderCanvas, true);
      }
    },
};
