/**
 * Playground 旋转 Gizmo
 * 路径: frontend/src/composables/playground/useRotateGizmo.js
 */
import {
  MeshBuilder,
  StandardMaterial,
  Color3,
  TransformNode,
  Vector3,
  Quaternion
} from "@babylonjs/core";

export function playgroundRotateGizmoData() {
  return {
    rotateGizmoRoot: null,
    rotateAxisMap: {},
    rotateAxisMaterials: {},
    hoveredRotateAxis: null,
    rotateDragState: null
  };
}

export const playgroundRotateGizmoMethods = {
    ensureRotateGizmo() {
      if (!this.scene || this.rotateGizmoRoot) {
        return;
      }
      const root = new Mesh("rotate-gizmo-root", this.scene);
      root.isPickable = false;
      root.metadata = { isTransformGizmo: true, kind: "rotate" };
      root.setEnabled(false);
      root.renderingGroupId = 2;
      // Babylon CreateTorus：主环在 XOZ(XZ) 平面，绕 Y 轴（拖该环 = 绕世界 Y 转）
      // 目标：XOY 上环 垂直 Z；YOZ 上环 垂直 X；XOZ 上环 垂直 Y
      const defs = [
        {
          key: "x",
          color: new Color3(1, 0.2, 0.2),
          diameter: 2.3,
          orient: Quaternion.RotationAxis(Vector3.Forward(), Math.PI / 2)
        },
        {
          key: "y",
          color: new Color3(0.15, 0.78, 0.35),
          diameter: 2.15,
          orient: Quaternion.Identity()
        },
        {
          key: "z",
          color: new Color3(0.2, 0.45, 1),
          diameter: 2.0,
          orient: Quaternion.RotationAxis(Vector3.Right(), Math.PI / 2)
        }
      ];
      defs.forEach(({ key, color, diameter, orient }) => {
        const mat = new StandardMaterial(`rotate-mat-${key}`, this.scene);
        mat.diffuseColor = color;
        mat.emissiveColor = color.scale(0.7);
        mat.depthFunction = Engine.ALWAYS;
        mat.disableDepthWrite = true;
        this.rotateAxisMaterials[key] = mat;
        const pivot = new TransformNode(`rotate-pivot-${key}`, this.scene);
        pivot.parent = root;
        pivot.rotationQuaternion = orient.clone();
        const ring = MeshBuilder.CreateTorus(
          `rotate-ring-${key}`,
          { diameter, thickness: 0.08, tessellation: 64 },
          this.scene
        );
        ring.parent = pivot;
        ring.material = mat;
        ring.isPickable = true;
        ring.renderingGroupId = 2;
        ring.metadata = { isTransformGizmo: true, kind: "rotate", axis: key };
        this.rotateAxisMap[key] = [ring];
      });
      this.rotateGizmoRoot = root;
    },
    updateRotateGizmo() {
      this.ensureRotateGizmo();
      if (!this.rotateGizmoRoot) {
        return;
      }
      const shouldShow = this.activeToolId === "rotate" && this.hasSelection;
      this.rotateGizmoRoot.setEnabled(shouldShow);
      if (!shouldShow) {
        this.hoveredRotateAxis = null;
        this.refreshRotateAxisColors();
        return;
      }
      const anchor = this.getRotateGizmoAnchorPosition();
      if (!anchor) {
        this.rotateGizmoRoot.setEnabled(false);
        return;
      }
      const scale = this.getGizmoScaleFactor(anchor);
      this.rotateGizmoRoot.position.copyFrom(anchor);
      this.rotateGizmoRoot.scaling.set(scale, scale, scale);
    },
    refreshRotateAxisColors() {
      const base = {
        x: new Color3(1, 0.2, 0.2),
        y: new Color3(0.15, 0.78, 0.35),
        z: new Color3(0.2, 0.45, 1)
      };
      ["x", "y", "z"].forEach((axis) => {
        const mat = this.rotateAxisMaterials[axis];
        if (!mat) {
          return;
        }
        const c = base[axis];
        const hovered = this.hoveredRotateAxis === axis;
        mat.diffuseColor = hovered ? c.scale(1.2) : c;
        mat.emissiveColor = hovered ? c.scale(1.2) : c.scale(0.7);
      });
    },
    pickRotateAxisAtPointer(x, y) {
      return this.pickGizmoAxisAtPointer(x, y, "rotate");
    },
    applyRotateDrag(pointerEvent) {
      if (!this.rotateDragState) {
        return;
      }
      const evt = pointerEvent?.event;
      const move = ((evt?.movementX ?? 0) + (evt?.movementY ?? 0)) * 0.008;
      if (!move) {
        return;
      }
      const axis = this.getAxisVector(this.rotateDragState.axis);
      const pivot = this.rotateDragState.pivot;
      this.rotateDragState.targets.forEach(({ mesh }) => {
        mesh.rotateAround(pivot, axis, move);
      });
      this.updateRotateGizmo();
      this.bumpAdjustPanelRevision();
    },
    stopRotateDrag() {
      this.rotateDragState = null;
      this.bumpAdjustPanelRevision();
      if (
        this.camera &&
        this.$refs.renderCanvas &&
        !this.isDragSelecting &&
        !this.translateDragState &&
        !this.lightDragState &&
        this.activeToolId !== "custom-draw"
      ) {
        this.camera.attachControl(this.$refs.renderCanvas, true);
      }
    },
};
