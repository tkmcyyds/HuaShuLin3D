/**
 * Playground 工具切换与快捷键
 * 路径: frontend/src/composables/playground/usePlaygroundTools.js
 */

export function playgroundToolsData() {
  return {
    activeToolId: null
  };
}

export const playgroundToolsMethods = {
    handleTool(tool) {
      const prev = this.activeToolId;
      const next = tool.id;

      if (prev === "custom-draw" && next !== "custom-draw") {
        this.disposeCustomDrawVisuals();
        this.resetCustomDrawSession();
      }

      this.activeToolId = next;
      if (next === "color") {
        this.syncDyeColorFromSelection();
      }
      this.deletePressCandidateName = null;
      this.stopDragSelection();
      this.stopTranslateDrag();
      this.stopRotateDrag();
      this.stopScaleDrag();
      this.stopLightDrag();
      switch (tool.id) {
        case "add-shape":
          break;
        case "delete":
          if (this.hasSelection) {
            this.deleteSelected();
          }
          break;
        default:
          break;
      }
      if (tool.id !== "translate") {
        this.hoveredTranslateAxis = null;
        this.refreshTranslateAxisColors();
      }
      if (tool.id !== "rotate") {
        this.hoveredRotateAxis = null;
        this.refreshRotateAxisColors();
      }
      if (tool.id !== "scale") {
        this.hoveredScaleAxis = null;
        this.refreshScaleAxisColors();
      }
      if (tool.id !== "mirror") {
        this.hoveredMirrorPlane = null;
        this.refreshMirrorPlaneColors();
      }
      if (tool.id !== "lighting") {
        this.hoveredLightAxis = null;
        this.refreshLightAxisColors();
      }
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
      this.updateLightGizmo();
      this.refreshMeshHighlights();
      if (this.shouldShowHiddenAsGhost()) {
        this.applyVisibilityToolGhostPreview();
      }
      if (next === "custom-draw") {
        this.resetCustomDrawSession();
      } else if (prev === "custom-draw") {
        if (this.camera && this.$refs.renderCanvas) {
          this.camera.attachControl(this.$refs.renderCanvas, true);
        }
      }
    },
};
