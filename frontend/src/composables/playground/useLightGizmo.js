/**
 * Playground 光照方向 Gizmo
 * 路径: frontend/src/composables/playground/useLightGizmo.js
 */
import {
  MeshBuilder,
  StandardMaterial,
  Color3,
  TransformNode,
  Vector3
} from "@babylonjs/core";
import { CreateLineSystem } from "@babylonjs/core/Meshes/Builders/linesBuilder";

export function playgroundLightGizmoData() {
  return {
    lightDirection: new Vector3(0, 1, 0),
    lightGizmoRoot: null,
    lightAxisMap: {},
    lightAxisMaterials: {},
    hoveredLightAxis: null,
    lightDragState: null,
    lightRayMesh: null,
    lightDirectionDotMesh: null
  };
}

export const playgroundLightGizmoMethods = {
    ensureLightGizmo() {
      if (!this.scene || this.lightGizmoRoot) {
        return;
      }
      const root = new Mesh("light-gizmo-root", this.scene);
      root.isPickable = false;
      root.metadata = { isTransformGizmo: true, kind: "light-root" };
      root.position = Vector3.Zero();
      root.setEnabled(false);
      root.renderingGroupId = 2;
      const defs = [
        {
          key: "x",
          color: new Color3(1, 0.2, 0.2),
          diameter: 1.92,
          orient: Quaternion.RotationAxis(Vector3.Forward(), Math.PI / 2)
        },
        {
          key: "y",
          color: new Color3(0.15, 0.78, 0.35),
          diameter: 1.8,
          orient: Quaternion.Identity()
        },
        {
          key: "z",
          color: new Color3(0.2, 0.45, 1),
          diameter: 1.68,
          orient: Quaternion.RotationAxis(Vector3.Right(), Math.PI / 2)
        }
      ];
      defs.forEach(({ key, color, diameter, orient }) => {
        const mat = new StandardMaterial(`light-rotate-mat-${key}`, this.scene);
        mat.diffuseColor = color;
        mat.emissiveColor = color.scale(0.75);
        mat.depthFunction = Engine.ALWAYS;
        mat.disableDepthWrite = true;
        this.lightAxisMaterials[key] = mat;
        const pivot = new TransformNode(`light-rotate-pivot-${key}`, this.scene);
        pivot.parent = root;
        pivot.rotationQuaternion = orient.clone();
        const ring = MeshBuilder.CreateTorus(
          `light-rotate-ring-${key}`,
          { diameter, thickness: 0.08, tessellation: 64 },
          this.scene
        );
        ring.parent = pivot;
        ring.material = mat;
        ring.isPickable = true;
        ring.renderingGroupId = 2;
        ring.metadata = { isTransformGizmo: true, kind: "light", axis: key };
        this.lightAxisMap[key] = [ring];
      });
      const rayMat = new StandardMaterial("light-ray-mat", this.scene);
      const rayColor = new Color3(1, 0.92, 0.4);
      rayMat.diffuseColor = rayColor;
      rayMat.emissiveColor = rayColor.scale(1.2);
      rayMat.disableLighting = true;
      const dot = MeshBuilder.CreateSphere(
        "light-direction-dot",
        { diameter: 0.16, segments: 16 },
        this.scene
      );
      dot.parent = root;
      dot.material = rayMat;
      dot.isPickable = false;
      dot.renderingGroupId = 2;
      this.lightDirectionDotMesh = dot;
      this.lightGizmoRoot = root;
      this.refreshLightDirectionVisual();
    },
    updateLightGizmo() {
      this.ensureLightGizmo();
      if (!this.lightGizmoRoot) {
        return;
      }
      const shouldShow = this.activeToolId === "lighting";
      this.lightGizmoRoot.setEnabled(shouldShow);
      if (!shouldShow) {
        this.hoveredLightAxis = null;
        this.refreshLightAxisColors();
        return;
      }
      const scale = this.getGizmoScaleFactor(Vector3.Zero());
      this.lightGizmoRoot.position = Vector3.Zero();
      this.lightGizmoRoot.scaling.set(scale, scale, scale);
      this.refreshLightDirectionVisual();
    },
    refreshLightAxisColors() {
      const base = {
        x: new Color3(1, 0.2, 0.2),
        y: new Color3(0.15, 0.78, 0.35),
        z: new Color3(0.2, 0.45, 1)
      };
      ["x", "y", "z"].forEach((axis) => {
        const mat = this.lightAxisMaterials[axis];
        if (!mat) {
          return;
        }
        const c = base[axis];
        const hovered = this.hoveredLightAxis === axis;
        mat.diffuseColor = hovered ? c.scale(1.2) : c;
        mat.emissiveColor = hovered ? c.scale(1.25) : c.scale(0.75);
      });
    },
    pickLightAxisAtPointer(x, y) {
      return this.pickGizmoAxisAtPointer(x, y, "light");
    },
    applyLightDirectionToScene() {
      if (this.mainLight) {
        this.mainLight.direction = this.lightDirection.clone();
      }
    },
    refreshLightDirectionVisual() {
      if (!this.scene || !this.lightGizmoRoot) {
        return;
      }
      let dir = this.lightDirection?.clone?.() ?? new Vector3(0, 1, 0);
      if (dir.lengthSquared() < 1e-8) {
        dir = new Vector3(0, 1, 0);
      }
      dir = dir.normalize();
      this.lightDirection = dir;
      this.applyLightDirectionToScene();
      const sphereRadius = 2.0;
      const start = dir.scale(-sphereRadius);
      const end = dir.scale(3.8);
      if (this.lightRayMesh && !this.lightRayMesh.isDisposed()) {
        this.lightRayMesh.dispose();
      }
      this.lightRayMesh = MeshBuilder.CreateLines(
        "light-direction-ray",
        { points: [start, end], updatable: false },
        this.scene
      );
      this.lightRayMesh.parent = this.lightGizmoRoot;
      this.lightRayMesh.color = new Color3(1, 0.92, 0.4);
      this.lightRayMesh.isPickable = false;
      this.lightRayMesh.renderingGroupId = 2;
      if (this.lightDirectionDotMesh && !this.lightDirectionDotMesh.isDisposed()) {
        this.lightDirectionDotMesh.position.copyFrom(end);
      }
    },
    applyLightDrag(pointerEvent) {
      if (!this.lightDragState) {
        return;
      }
      const evt = pointerEvent?.event;
      const move = ((evt?.movementX ?? 0) + (evt?.movementY ?? 0)) * 0.008;
      if (!move) {
        return;
      }
      const axis = this.getAxisVector(this.lightDragState.axis);
      this.lightDirection = Vector3.TransformCoordinates(
        this.lightDirection,
        Matrix.RotationAxis(axis, move)
      ).normalize();
      this.refreshLightDirectionVisual();
    },
    stopLightDrag() {
      this.lightDragState = null;
      if (
        this.camera &&
        this.$refs.renderCanvas &&
        !this.isDragSelecting &&
        !this.translateDragState &&
        !this.rotateDragState &&
        !this.scaleDragState &&
        this.activeToolId !== "custom-draw"
      ) {
        this.camera.attachControl(this.$refs.renderCanvas, true);
      }
    },
};
