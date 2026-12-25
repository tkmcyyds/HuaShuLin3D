/**
 * Playground 形状选中、框选、删除与显隐
 * 路径: frontend/src/composables/playground/usePlaygroundSelection.js
 */
import { VISIBILITY_TOOL_GHOST_ALPHA } from "../../constants/playgroundConstants.js";
import { isUserShapeMesh } from "../../utils/playgroundMeshFilter.js";

export function playgroundSelectionData() {
  return {
    selectedMeshNames: [],
    hoveredMeshName: null,
    deletePressCandidateName: null,
    marqueeBoxSelectEnabled: false,
    marqueeMultiSelectEnabled: false,
    isDragSelecting: false,
    marqueeAfterVisibility: false,
    dragStart: { x: 0, y: 0 },
    dragCurrent: { x: 0, y: 0 }
  };
}

export const playgroundSelectionMethods = {
    getShapeMeshes() {
      if (!this.scene) {
        return [];
      }
      return this.scene.meshes.filter(
        (mesh) => mesh && mesh.name !== "ground" && !mesh.isDisposed() && this.isShapeMesh(mesh)
      );
    },
    getSelectedMeshes() {
      if (!this.scene || !this.selectedMeshNames.length) {
        return [];
      }
      return this.selectedMeshNames
        .map((name) => this.scene.getMeshByName(name))
        .filter((mesh) => !!mesh && !mesh.isDisposed());
    },
    getMeshByName(name) {
      if (!this.scene || !name) {
        return null;
      }
      const mesh = this.scene.getMeshByName(name);
      return mesh && !mesh.isDisposed() ? mesh : null;
    },
    isShapeMesh(mesh) {
      return isUserShapeMesh(mesh);
    },
    clearSelection() {
      if (!this.selectedMeshNames.length) {
        return;
      }
      this.selectedMeshNames = [];
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
      this.bumpAdjustPanelRevision();
    },
    setSelectedMeshes(meshes, { additive = false } = {}) {
      const names = meshes.filter((m) => this.isShapeMesh(m)).map((m) => m.name);
      if (!additive) {
        this.selectedMeshNames = [...new Set(names)];
      } else {
        const merged = new Set(this.selectedMeshNames);
        names.forEach((n) => merged.add(n));
        this.selectedMeshNames = [...merged];
      }
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
      this.bumpAdjustPanelRevision();
    },
    removeSelectedMeshByName(name) {
      this.selectedMeshNames = this.selectedMeshNames.filter((n) => n !== name);
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
    },
    applyMeshVisual(mesh) {
      if (!this.isShapeMesh(mesh)) {
        return;
      }
      const isSelected = this.selectedMeshNames.includes(mesh.name);
      const isHovered = this.hoveredMeshName === mesh.name;
      mesh.renderOverlay = false;
      mesh.renderOutline = false;
      mesh.disableEdgesRendering();
      if (isSelected) {
        mesh.enableEdgesRendering();
        mesh.edgesWidth = 7;
        mesh.edgesColor = new Color4(1, 1, 1, 1);
        // 红色半透明叠层 + 白色边缘，形成双层选中视觉
        mesh.renderOverlay = true;
        mesh.overlayColor = new Color3(1, 0.15, 0.15);
        mesh.overlayAlpha = 0.28;
        return;
      }
      if (isHovered) {
        mesh.enableEdgesRendering();
        mesh.edgesWidth = 5;
        mesh.edgesColor = new Color4(0.22, 0.74, 0.98, 1);
        mesh.renderOverlay = true;
        mesh.overlayColor = new Color3(0.22, 0.74, 0.98);
        mesh.overlayAlpha = 0.18;
      }
    },
    refreshMeshHighlights() {
      this.getShapeMeshes().forEach((mesh) => this.applyMeshVisual(mesh));
    },
    getSelectionWorldBounds() {
      const meshes = this.getSelectedMeshes();
      if (!meshes.length) {
        return null;
      }
      const min = new Vector3(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY);
      const max = new Vector3(Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY);
      meshes.forEach((mesh) => {
        const box = mesh.getBoundingInfo().boundingBox;
        const bmin = box.minimumWorld;
        const bmax = box.maximumWorld;
        min.x = Math.min(min.x, bmin.x);
        min.y = Math.min(min.y, bmin.y);
        min.z = Math.min(min.z, bmin.z);
        max.x = Math.max(max.x, bmax.x);
        max.y = Math.max(max.y, bmax.y);
        max.z = Math.max(max.z, bmax.z);
      });
      const center = new Vector3(
        (min.x + max.x) * 0.5,
        (min.y + max.y) * 0.5,
        (min.z + max.z) * 0.5
      );
      const size = new Vector3(max.x - min.x, max.y - min.y, max.z - min.z);
      return { min, max, center, size };
    },
    pickTopShapeMesh(pickInfo) {
      const mesh = pickInfo?.hit ? pickInfo.pickedMesh : null;
      if (!this.isShapeMesh(mesh)) {
        return null;
      }
      if (this.isMeshLogicallyHidden(mesh) && !this.canPickLogicallyHiddenShape()) {
        return null;
      }
      return mesh;
    },
    handleMarqueeClick(mesh) {
      if (!mesh) {
        if (!this.marqueeMultiSelectEnabled) {
          this.clearSelection();
        }
        return;
      }
      const additive = this.marqueeMultiSelectEnabled;
      this.setSelectedMeshes([mesh], { additive });
    },
    stopDragSelection() {
      if (this.isDragSelecting) {
        this.isDragSelecting = false;
      }
      if (
        this.camera &&
        this.$refs.renderCanvas &&
        !this.translateDragState &&
        this.activeToolId !== "custom-draw"
      ) {
        this.camera.attachControl(this.$refs.renderCanvas, true);
      }
    },
    isMeshInsideRect(mesh, rect) {
      if (!this.scene || !this.camera || !this.engine) {
        return false;
      }
      const info = mesh.getBoundingInfo();
      const vertices = info.boundingBox.vectorsWorld;
      const width = this.engine.getRenderWidth();
      const height = this.engine.getRenderHeight();
      const world = Matrix.IdentityReadOnly;
      const transform = this.scene.getTransformMatrix();
      const viewport = this.camera.viewport.toGlobal(width, height);
      return vertices.every((point) => {
        const screen = Vector3.Project(point, world, transform, viewport);
        return (
          screen.x >= rect.minX &&
          screen.x <= rect.maxX &&
          screen.y >= rect.minY &&
          screen.y <= rect.maxY
        );
      });
    },
    selectMeshesInMarqueeRect() {
      const rect = {
        minX: Math.min(this.dragStart.x, this.dragCurrent.x),
        minY: Math.min(this.dragStart.y, this.dragCurrent.y),
        maxX: Math.max(this.dragStart.x, this.dragCurrent.x),
        maxY: Math.max(this.dragStart.y, this.dragCurrent.y)
      };
      const picked = this.getShapeMeshes().filter(
        (mesh) =>
          this.isMeshInsideRect(mesh, rect) &&
          (!this.isMeshLogicallyHidden(mesh) ||
            this.canPickLogicallyHiddenShape())
      );
      this.setSelectedMeshes(picked, { additive: this.marqueeMultiSelectEnabled });
    },
    deleteSelected() {
      const targets = this.getSelectedMeshes();
      if (!targets.length) {
        return;
      }
      targets.forEach((mesh) => mesh.dispose());
      this.selectedMeshNames = [];
      this.hoveredMeshName = null;
      this.deletePressCandidateName = null;
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
    },
    deleteMeshByName(name) {
      const mesh = this.getMeshByName(name);
      if (!mesh) {
        return;
      }
      mesh.dispose();
      this.removeSelectedMeshByName(name);
      if (this.hoveredMeshName === name) {
        this.hoveredMeshName = null;
      }
      if (this.deletePressCandidateName === name) {
        this.deletePressCandidateName = null;
      }
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
    },
    canPickLogicallyHiddenShape() {
      return false;
    },
    shouldShowHiddenAsGhost() {
      return false;
    },
    deselectLogicallyHiddenFromSelection() {
      const next = this.selectedMeshNames.filter((name) => {
        const m = this.getMeshByName(name);
        return m && !this.isMeshLogicallyHidden(m);
      });
      if (next.length === this.selectedMeshNames.length) {
        return;
      }
      this.selectedMeshNames = next;
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
    },
    isMeshLogicallyHidden(mesh) {
      if (!mesh || !this.isShapeMesh(mesh)) {
        return false;
      }
      const meta = mesh.metadata || {};
      if (meta.userHidden === true) {
        return true;
      }
      if (!mesh.isVisible && meta.userHidden !== false) {
        return true;
      }
      return false;
    },
    applyVisibilityToolGhostPreview() {
      if (!this.shouldShowHiddenAsGhost()) {
        return;
      }
      this.getShapeMeshes().forEach((mesh) => {
        const meta = mesh.metadata || (mesh.metadata = {});
        if (!mesh.isVisible && meta.userHidden !== false) {
          meta.userHidden = true;
        }
        if (meta.userHidden === true) {
          mesh.isVisible = true;
          mesh.visibility = VISIBILITY_TOOL_GHOST_ALPHA;
        }
      });
    },
    clearVisibilityToolGhostPreview() {
      this.getShapeMeshes().forEach((mesh) => {
        const meta = mesh.metadata;
        if (!meta || meta.userHidden !== true) {
          return;
        }
        mesh.isVisible = false;
        mesh.visibility = 1;
      });
    },
    setSelectedShapesHidden(wantHidden) {
      const meshes = this.getSelectedMeshes();
      if (!meshes.length) {
        return;
      }
      meshes.forEach((mesh) => {
        if (!this.isShapeMesh(mesh)) {
          return;
        }
        const meta = mesh.metadata || (mesh.metadata = {});
        if (wantHidden) {
          meta.userHidden = true;
          if (this.shouldShowHiddenAsGhost()) {
            mesh.isVisible = true;
            mesh.visibility = VISIBILITY_TOOL_GHOST_ALPHA;
          } else {
            mesh.isVisible = false;
            mesh.visibility = 1;
          }
        } else {
          meta.userHidden = false;
          mesh.isVisible = true;
          mesh.visibility = 1;
        }
      });
      if (this.shouldShowHiddenAsGhost()) {
        this.applyVisibilityToolGhostPreview();
      }
      this.refreshMeshHighlights();
    },
    onVisibilityHideCheckboxChange(evt) {
      const el = evt.target;
      if (!this.getSelectedMeshes().length) {
        el.checked = false;
        el.indeterminate = false;
        return;
      }
      this.setSelectedShapesHidden(el.checked);
      this.syncVisibilityToolCheckbox();
    },
    syncVisibilityToolCheckbox() {
      this.$nextTick(() => {
        const el = this.$refs.visibilityHideCheckbox;
        if (!el || this.activeToolId !== "visibility") {
          return;
        }
        const meshes = this.getSelectedMeshes();
        if (!meshes.length) {
          el.checked = false;
          el.indeterminate = false;
          return;
        }
        const hiddenCount = meshes.filter((m) =>
          this.isMeshLogicallyHidden(m)
        ).length;
        el.checked = hiddenCount === meshes.length;
        el.indeterminate = hiddenCount > 0 && hiddenCount < meshes.length;
      });
    },
};
