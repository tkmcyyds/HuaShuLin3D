/**
 * Playground 镜像 Gizmo
 * 路径: frontend/src/composables/playground/useMirrorGizmo.js
 */
import {
  Mesh,
  MeshBuilder,
  StandardMaterial,
  Color3,
  Color4,
  Vector3,
  Engine
} from "@babylonjs/core";
import {
  getMeshAabbCenterWorld,
  mirrorMeshAcrossPlane as mirrorMeshAcrossPlaneUtil
} from "../../utils/mirrorMesh.js";
import {
  MIRROR_GIZMO_PLANE_SIZE,
  MIRROR_GIZMO_CORNER_CUBE_SIZE,
  MIRROR_GIZMO_LAYOUT_VERSION
} from "../../constants/playgroundConstants.js";

export function playgroundMirrorGizmoData() {
  return {
    mirrorGizmoRoot: null,
    mirrorPlaneMeshes: {},
    mirrorPlaneMaterials: {},
    hoveredMirrorPlane: null
  };
}

export const playgroundMirrorGizmoMethods = {
    disposeMirrorGizmo() {
      if (this.mirrorGizmoRoot && !this.mirrorGizmoRoot.isDisposed()) {
        this.mirrorGizmoRoot.dispose(false, true);
      }
      this.mirrorGizmoRoot = null;
      this.mirrorPlaneMeshes = {};
      Object.values(this.mirrorPlaneMaterials || {}).forEach((mat) => {
        if (mat && !mat.isDisposed()) {
          mat.dispose();
        }
      });
      this.mirrorPlaneMaterials = {};
    },
    ensureMirrorGizmo() {
      if (!this.scene) {
        return;
      }
      if (
        this.mirrorGizmoRoot &&
        !this.mirrorGizmoRoot.isDisposed() &&
        this.mirrorGizmoRoot.metadata?.mirrorLayoutVersion === MIRROR_GIZMO_LAYOUT_VERSION
      ) {
        return;
      }
      this.disposeMirrorGizmo();
      const scene = this.scene;
      const root = new Mesh("mirror-gizmo-root", scene);
      root.isPickable = false;
      root.renderingGroupId = 2;
      root.metadata = {
        isTransformGizmo: true,
        kind: "mirror-root",
        mirrorLayoutVersion: MIRROR_GIZMO_LAYOUT_VERSION
      };
      root.setEnabled(false);
      const s = MIRROR_GIZMO_PLANE_SIZE;
      const h = s * 0.5;
      const defs = [
        {
          plane: "xoy",
          pos: new Vector3(-h, -h, 0),
          rot: new Vector3(0, 0, 0),
          color: new Color3(0.28, 0.62, 1)
        },
        {
          plane: "xoz",
          pos: new Vector3(-h, 0, -h),
          rot: new Vector3(Math.PI / 2, 0, 0),
          color: new Color3(1, 0.32, 0.22)
        },
        {
          plane: "yoz",
          pos: new Vector3(0, -h, -h),
          rot: new Vector3(0, -Math.PI / 2, 0),
          color: new Color3(0.22, 0.88, 0.42)
        }
      ];
      defs.forEach(({ plane, pos, rot, color }) => {
        const mat = new StandardMaterial(`mirror-plane-mat-${plane}`, scene);
        mat.diffuseColor = color;
        mat.alpha = 0.55;
        mat.backFaceCulling = false;
        mat.emissiveColor = color.scale(0.35);
        mat.depthFunction = Engine.ALWAYS;
        mat.disableDepthWrite = true;
        mat.disableDepthTest = true;
        this.mirrorPlaneMaterials[plane] = mat;
        const face = MeshBuilder.CreatePlane(
          `mirror-plane-${plane}`,
          { width: s, height: s },
          scene
        );
        face.parent = root;
        face.position = pos.clone();
        face.rotation = rot.clone();
        face.material = mat;
        face.renderingGroupId = 2;
        face.isPickable = true;
        face.metadata = { isTransformGizmo: true, kind: "mirror", plane };
        face.enableEdgesRendering();
        face.edgesWidth = 5.6;
        face.edgesColor = new Color4(color.r, color.g, color.b, 1);
        this.mirrorPlaneMeshes[plane] = face;
      });
      const centerMat = new StandardMaterial("mirror-corner-cube-mat", scene);
      centerMat.diffuseColor = new Color3(0.96, 0.97, 1);
      centerMat.emissiveColor = new Color3(0.22, 0.22, 0.26);
      centerMat.depthFunction = Engine.ALWAYS;
      centerMat.disableDepthWrite = true;
      centerMat.disableDepthTest = true;
      const center = MeshBuilder.CreateBox(
        "mirror-corner-cube",
        { size: MIRROR_GIZMO_CORNER_CUBE_SIZE },
        scene
      );
      center.parent = root;
      center.position.set(0, 0, 0);
      center.material = centerMat;
      center.renderingGroupId = 2;
      center.isPickable = false;
      center.metadata = { isTransformGizmo: true, kind: "mirror-center" };
      this.mirrorGizmoRoot = root;
    },
    applyMirrorGizmoRenderLayer() {
      const root = this.mirrorGizmoRoot;
      if (!root || root.isDisposed()) {
        return;
      }
      root.renderingGroupId = 2;
      Object.values(this.mirrorPlaneMeshes || {}).forEach((face) => {
        if (!face || face.isDisposed()) {
          return;
        }
        face.renderingGroupId = 2;
        const mat = face.material;
        if (mat) {
          mat.depthFunction = Engine.ALWAYS;
          mat.disableDepthWrite = true;
          mat.disableDepthTest = true;
        }
      });
      const children = root.getChildMeshes?.() || [];
      children.forEach((m) => {
        if (!m || m.isDisposed()) {
          return;
        }
        m.renderingGroupId = 2;
      });
    },
    setMirrorGizmoVisible(visible) {
      if (!this.mirrorGizmoRoot) {
        return;
      }
      this.applyMirrorGizmoRenderLayer();
      this.mirrorGizmoRoot.setEnabled(visible);
      if (!visible) {
        this.hoveredMirrorPlane = null;
        this.refreshMirrorPlaneColors();
      }
    },
    refreshMirrorPlaneColors() {
      const base = {
        xoy: new Color3(0.28, 0.62, 1),
        xoz: new Color3(1, 0.32, 0.22),
        yoz: new Color3(0.22, 0.88, 0.42)
      };
      ["xoy", "xoz", "yoz"].forEach((plane) => {
        const mat = this.mirrorPlaneMaterials[plane];
        const face = this.mirrorPlaneMeshes[plane];
        if (!mat) {
          return;
        }
        const c = base[plane];
        const hovered = this.hoveredMirrorPlane === plane;
        const show = hovered ? c.scale(1.18) : c;
        mat.diffuseColor = show;
        mat.emissiveColor = hovered ? show.scale(0.78) : c.scale(0.35);
        if (face?.edgesRenderer) {
          face.edgesColor = new Color4(show.r, show.g, show.b, 1);
        }
      });
    },
    getMirrorGizmoAnchorPosition() {
      const bounds = this.getSelectionWorldBounds();
      if (bounds?.center) {
        const { x, y, z } = bounds.center;
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
          return bounds.center.clone();
        }
      }
      const meshes = this.getSelectedMeshes();
      if (meshes.length === 1) {
        return getMeshAabbCenterWorld(meshes[0]);
      }
      return null;
    },
    updateMirrorGizmo() {
      this.ensureMirrorGizmo();
      if (!this.mirrorGizmoRoot) {
        return;
      }
      this.applyMirrorGizmoRenderLayer();
      const shouldShow = this.activeToolId === "mirror" && this.hasSelection;
      this.setMirrorGizmoVisible(shouldShow);
      if (!shouldShow) {
        return;
      }
      const anchor = this.getMirrorGizmoAnchorPosition();
      if (!anchor) {
        this.setMirrorGizmoVisible(false);
        return;
      }
      const scale = this.getGizmoScaleFactor(anchor);
      this.mirrorGizmoRoot.position.copyFrom(anchor);
      this.mirrorGizmoRoot.scaling.set(scale, scale, scale);
    },
    pickMirrorPlaneAtPointer(x, y) {
      if (!this.scene || !this.camera) {
        return null;
      }
      const predicate = (m) =>
        !!m &&
        !m.isDisposed() &&
        typeof m.isEnabled === "function" &&
        m.isEnabled() &&
        m.isPickable &&
        m.metadata?.kind === "mirror";
      const hits = this.scene.multiPick(x, y, predicate, this.camera);
      if (!hits?.length) {
        return null;
      }
      const sorted = hits
        .filter((h) => h?.hit && h.pickedMesh)
        .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
      return sorted[0]?.pickedMesh?.metadata?.plane ?? null;
    },
    getMeshWorldGeometricCenter(mesh) {
      return getMeshAabbCenterWorld(mesh);
    },
    mirrorMeshAcrossPlane(mesh, plane) {
      mirrorMeshAcrossPlaneUtil(mesh, plane);
    },
    applyMirrorAcrossPlaneToSelection(plane) {
      if (!plane) {
        return;
      }
      const meshes = this.getSelectedMeshes();
      if (!meshes.length) {
        return;
      }
      meshes.forEach((mesh) => {
        if (!this.isShapeMesh(mesh)) {
          return;
        }
        this.mirrorMeshAcrossPlane(mesh, plane);
      });
      this.updateMirrorGizmo();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.bumpAdjustPanelRevision();
    },
};
