/**
 * Playground 画布指针事件分发
 * 路径: frontend/src/composables/playground/usePlaygroundPointer.js
 */
import { CUSTOM_DRAW_CLICK_DRAG_THRESHOLD_SQ } from "../../constants/playgroundConstants.js";

export const playgroundPointerMethods = {
    handlePointerEvent(pointerInfo) {
      if (!this.scene) {
        return;
      }
      switch (pointerInfo.type) {
        case PointerEventTypes.POINTERMOVE:
          this.handlePointerMove(pointerInfo);
          break;
        case PointerEventTypes.POINTERDOWN:
          this.handlePointerDown(pointerInfo);
          break;
        case PointerEventTypes.POINTERUP:
          this.handlePointerUp(pointerInfo);
          break;
        default:
          break;
      }
    },
    handlePointerMove(pointerInfo) {
      if (this.activeToolId === "custom-draw") {
        this.updateCustomDrawFromPointerMove();
        const ev = pointerInfo.event;
        if (
          this.customDrawLeftButtonDown &&
          ev &&
          typeof ev.clientX === "number" &&
          typeof ev.buttons === "number" &&
          (ev.buttons & 1)
        ) {
          const dx = ev.clientX - this.customDrawLeftDownClientX;
          const dy = ev.clientY - this.customDrawLeftDownClientY;
          if (dx * dx + dy * dy > CUSTOM_DRAW_CLICK_DRAG_THRESHOLD_SQ) {
            this.customDrawLeftDragBeyondThreshold = true;
          }
        }
        this.hoveredMeshName = null;
        this.refreshMeshHighlights();
        return;
      }
      if (this.isAddShapePlacementMode) {
        this.updateAddShapePlacementFromPointerMove();
        const ev = pointerInfo.event;
        if (
          this.addShapePlacementLeftButtonDown &&
          ev &&
          typeof ev.clientX === "number" &&
          typeof ev.buttons === "number" &&
          (ev.buttons & 1)
        ) {
          const dx = ev.clientX - this.addShapePlacementLeftDownClientX;
          const dy = ev.clientY - this.addShapePlacementLeftDownClientY;
          if (dx * dx + dy * dy > CUSTOM_DRAW_CLICK_DRAG_THRESHOLD_SQ) {
            this.addShapePlacementLeftDragBeyondThreshold = true;
          }
        }
        this.hoveredMeshName = null;
        this.refreshMeshHighlights();
        return;
      }
      const mesh = this.pickTopShapeMesh(pointerInfo.pickInfo);
      const toolSupportsHover =
        this.activeToolId === "delete" ||
        this.activeToolId === "marquee" ||
        ((this.activeToolId === "translate" ||
          this.activeToolId === "rotate" ||
          this.activeToolId === "scale" ||
          this.activeToolId === "mirror") &&
          !this.hasSelection);
      this.hoveredMeshName = toolSupportsHover && mesh ? mesh.name : null;
      if (this.activeToolId === "translate") {
        this.hoveredTranslateAxis = this.translateDragState
          ? this.translateDragState.axis
          : this.pickGizmoAxisAtPointer(
              this.scene.pointerX,
              this.scene.pointerY,
              "translate"
            );
        this.refreshTranslateAxisColors();
        this.applyTranslateDrag();
      }
      if (this.activeToolId === "rotate") {
        this.hoveredRotateAxis = this.rotateDragState
          ? this.rotateDragState.axis
          : this.pickRotateAxisAtPointer(
              this.scene.pointerX,
              this.scene.pointerY
            );
        this.refreshRotateAxisColors();
        this.applyRotateDrag(pointerInfo);
      }
      if (this.activeToolId === "scale") {
        this.hoveredScaleAxis = this.scaleDragState
          ? this.scaleDragState.axis
          : this.pickGizmoAxisAtPointer(
              this.scene.pointerX,
              this.scene.pointerY,
              "scale"
            );
        this.refreshScaleAxisColors();
        this.applyScaleDrag(pointerInfo);
      }
      if (this.activeToolId === "mirror") {
        this.hoveredMirrorPlane = this.pickMirrorPlaneAtPointer(
          this.scene.pointerX,
          this.scene.pointerY
        );
        this.refreshMirrorPlaneColors();
      }
      if (this.activeToolId === "lighting") {
        this.hoveredLightAxis = this.lightDragState
          ? this.lightDragState.axis
          : this.pickLightAxisAtPointer(this.scene.pointerX, this.scene.pointerY);
        this.refreshLightAxisColors();
        this.applyLightDrag(pointerInfo);
      }
      if (this.isDragSelecting) {
        this.dragCurrent = { x: this.scene.pointerX, y: this.scene.pointerY };
      }
      this.refreshMeshHighlights();
    },
    handlePointerDown(pointerInfo) {
      const evt = pointerInfo.event;
      const button = evt?.button;
      if (this.activeToolId === "custom-draw") {
        if (button === 0) {
          this.onCustomDrawLeftPointerDown(pointerInfo);
        }
        return;
      }
      const mesh = this.pickTopShapeMesh(pointerInfo.pickInfo);
      if (this.activeToolId === "add-shape" && this.shapePlacementMode) {
        if (button === 0) {
          this.onAddShapePlacementLeftPointerDown(pointerInfo);
        }
        return;
      }
      if (this.activeToolId === "delete") {
        if (button === 0 && !this.hasSelection && mesh) {
          this.deletePressCandidateName = mesh.name;
        }
        return;
      }
      if (this.activeToolId === "translate") {
        if (button !== 0) {
          return;
        }
        const axis = this.pickGizmoAxisAtPointer(
          this.scene.pointerX,
          this.scene.pointerY,
          "translate"
        );
        if (axis && this.hasSelection) {
          this.translateDragState = this.buildTranslateDragState(axis);
          this.hoveredTranslateAxis = axis;
          this.refreshTranslateAxisColors();
          if (this.translateDragState && this.camera) {
            this.camera.detachControl();
          }
          return;
        }
        if (!this.hasSelection && mesh) {
          this.setSelectedMeshes([mesh], { additive: false });
        }
        return;
      }
      if (this.activeToolId === "rotate") {
        if (button !== 0) {
          return;
        }
        const axis = this.pickRotateAxisAtPointer(
          this.scene.pointerX,
          this.scene.pointerY
        );
        if (axis && this.hasSelection) {
          this.rotateDragState = {
            axis,
            pivot: this.getRotateGizmoAnchorPosition() ?? Vector3.Zero(),
            targets: this.getSelectedMeshes().map((mesh) => ({ mesh }))
          };
          this.hoveredRotateAxis = axis;
          this.refreshRotateAxisColors();
          if (this.camera) {
            this.camera.detachControl();
          }
          return;
        }
        if (!this.hasSelection && mesh) {
          this.setSelectedMeshes([mesh], { additive: false });
        }
        return;
      }
      if (this.activeToolId === "scale") {
        if (button !== 0) {
          return;
        }
        const axis = this.pickGizmoAxisAtPointer(
          this.scene.pointerX,
          this.scene.pointerY,
          "scale"
        );
        if (axis && this.hasSelection) {
          this.scaleDragState = {
            axis,
            targets: this.getSelectedMeshes().map((mesh) => ({
              mesh,
              baseScale: mesh.scaling.clone(),
              cum: { x: 1, y: 1, z: 1 }
            }))
          };
          this.hoveredScaleAxis = axis;
          this.refreshScaleAxisColors();
          if (this.camera) {
            this.camera.detachControl();
          }
          return;
        }
        if (!this.hasSelection && mesh) {
          this.setSelectedMeshes([mesh], { additive: false });
        }
        return;
      }
      if (this.activeToolId === "mirror") {
        if (button !== 0) {
          return;
        }
        const plane = this.pickMirrorPlaneAtPointer(
          this.scene.pointerX,
          this.scene.pointerY
        );
        if (plane && this.hasSelection) {
          this.applyMirrorAcrossPlaneToSelection(plane);
          return;
        }
        if (!this.hasSelection && mesh) {
          this.setSelectedMeshes([mesh], { additive: false });
        }
        return;
      }
      if (this.activeToolId === "lighting") {
        if (button !== 0) {
          return;
        }
        const axis = this.pickLightAxisAtPointer(this.scene.pointerX, this.scene.pointerY);
        if (axis) {
          this.lightDragState = { axis };
          this.hoveredLightAxis = axis;
          this.refreshLightAxisColors();
          if (this.camera) {
            this.camera.detachControl();
          }
        }
        return;
      }
      if (this.activeToolId !== "marquee") {
        return;
      }
      if (this.marqueeBoxSelectEnabled && button === 0) {
        this.isDragSelecting = true;
        this.dragStart = { x: this.scene.pointerX, y: this.scene.pointerY };
        this.dragCurrent = { ...this.dragStart };
        if (this.camera) {
          this.camera.detachControl();
        }
      }
      if (!this.marqueeBoxSelectEnabled && button === 0) {
        this.handleMarqueeClick(mesh);
      }
      if (this.marqueeMultiSelectEnabled && button === 2 && mesh) {
        if (this.selectedMeshNames.includes(mesh.name)) {
          this.removeSelectedMeshByName(mesh.name);
        }
      }
    },
    handlePointerUp(pointerInfo) {
      const evt = pointerInfo.event;
      const button = evt?.button;
      if (this.activeToolId === "custom-draw") {
        if (button === 0) {
          this.onCustomDrawLeftPointerUp(pointerInfo);
        }
        return;
      }
      if (this.activeToolId === "add-shape" && this.shapePlacementMode) {
        if (button === 0) {
          this.onAddShapePlacementLeftPointerUp(pointerInfo);
        }
        return;
      }
      const mesh = this.pickTopShapeMesh(pointerInfo.pickInfo);
      if (this.activeToolId === "delete") {
        if (button !== 0 || this.hasSelection) {
          this.deletePressCandidateName = null;
          return;
        }
        if (
          this.deletePressCandidateName &&
          mesh &&
          mesh.name === this.deletePressCandidateName
        ) {
          this.deleteMeshByName(mesh.name);
        }
        this.deletePressCandidateName = null;
        return;
      }
      if (this.activeToolId === "translate") {
        if (button === 0) {
          this.stopTranslateDrag();
        }
        return;
      }
      if (this.activeToolId === "rotate") {
        if (button === 0) {
          this.stopRotateDrag();
        }
        return;
      }
      if (this.activeToolId === "scale") {
        if (button === 0) {
          this.stopScaleDrag();
        }
        return;
      }
      if (this.activeToolId === "lighting") {
        if (button === 0) {
          this.stopLightDrag();
        }
        return;
      }
      if (this.activeToolId !== "marquee") {
        return;
      }
      if (this.marqueeBoxSelectEnabled && button === 0 && this.isDragSelecting) {
        const movedX = Math.abs(this.dragCurrent.x - this.dragStart.x);
        const movedY = Math.abs(this.dragCurrent.y - this.dragStart.y);
        const moved = movedX > 4 || movedY > 4;
        if (!moved) {
          this.handleMarqueeClick(mesh);
        } else {
          this.selectMeshesInMarqueeRect();
        }
        this.stopDragSelection();
      }
    },
    handleCanvasContextMenu() {
      if (this.activeToolId === "marquee" && this.marqueeMultiSelectEnabled) {
        return;
      }
    },
};
