<!--
  Playground 三维建模主页面（编排层）
  路径: frontend/src/views/playground.vue

  拆分模块索引:
  - frontend/src/constants/playgroundConstants.js      数值常量
  - frontend/src/constants/playgroundToolIcons.js      工具栏 SVG
  - frontend/src/constants/playgroundToolGroups.js     工具栏分组
  - frontend/src/constants/playgroundPolyhedronOptions.js
  - frontend/src/utils/customSolidMesh.js              自定义闭合体网格
  - frontend/src/utils/shapeVertexEdit.js              平移工具几何端点读写与网格重建
  - frontend/src/utils/colorUtils.js                   颜色转换
  - frontend/src/utils/shapeMaterial.js                形状材质
  - frontend/src/utils/playgroundGlobalHistory.js      全局撤销栈
  - frontend/src/components/playground/PlaygroundToolbar.vue
  - frontend/src/components/playground/PlaygroundToolDetails.vue
  - frontend/src/components/playground/panels/*.vue      各工具细节面板
  - frontend/src/styles/playground-tool-ui.css         工具栏/面板样式（本页不再重复定义）
  本页 <style scoped> 仅保留根布局、画布、框选、设置侧栏等；工具 UI 由子组件 @import 上述 CSS。
-->
<template>
  <div class="playground-root">
    <PlaygroundMenuBar
      :nickname="displayNickname"
      :is-admin="isAdmin"
      :canvas-show-ground="canvasShowGround"
      :canvas-show-axes="canvasShowAxes"
      :canvas-show-grid="canvasShowGrid"
      @save="onSettingsExportAction('save')"
      @save-as="onSettingsExportAction('saveAs')"
      @export-as="onSettingsExportAction('exportAs')"
      @open-local="openProjectLocal"
      @open-cloud="openProjectCloud"
      @clear-scene="openClearSceneDialog"
      @go-home="onGoHomeRequest"
      @logout="openLogoutDialog"
      @toggle-ground="toggleCanvasGroundVisible"
      @toggle-axes="toggleCanvasAxesVisible"
      @toggle-grid="toggleCanvasGridVisible"
      @reset-camera-view="resetCameraView"
      @show-shortcuts-help="showShortcutsHelp"
    />
    <div class="canvas-layer">
      <canvas
        ref="renderCanvas"
        class="render-canvas"
        :class="{
          'delete-cursor': isDeleteHoverMode,
          'placement-mode-canvas': isAddShapePlacementMode,
          'custom-draw-canvas': isCustomDrawTool
        }"
        @contextmenu.prevent="handleCanvasContextMenu($event)"
      ></canvas>
      <div
        v-if="isDragSelecting"
        class="marquee-rect"
        :style="marqueeRectStyle"
      ></div>
    </div>
    <PlaygroundToolbar
      :tool-groups="toolGroups"
      :active-tool-id="activeToolId"
      @select-tool="handleTool"
    />

    <PlaygroundToolDetails
      ref="toolDetails"
      :active-tool-id="activeToolId"
      v-model:collapsed="toolDetailsCollapsed"
      :has-active-tool-details="hasActiveToolDetails"
      :active-tool-details-title="activeToolDetailsTitle"
      :has-selection="hasSelection"
      :selected-mesh-count="selectedMeshNames.length"
      :polyhedron-options="polyhedronOptions"
      :dye-tool-color="dyeToolColor"
      :dye-tool-color-hex-display="dyeToolColorHexDisplay"
      :dye-fill-type="dyeFillType"
      :dye-fill-opacity="dyeFillOpacity"
      :dye-fill-angle="dyeFillAngle"
      :dye-gradient="dyeGradient"
      :dye-gradient-stop-index="dyeGradientStopIndex"
      :dye-texture-id="dyeTextureId"
      :dye-image-url="dyeImageUrl"
      :shape-form="shapeForm"
      v-model:shape-placement-mode="shapePlacementMode"
      :add-shape-placement-phase-hint="addShapePlacementPhaseHint"
      :add-shape-color-hex-display="addShapeColorHexDisplay"
      :custom-draw-vertices-count="customDrawVertices.length"
      :custom-draw-phase-hint="customDrawPhaseHint"
      :translate-move-step="translateMoveStep"
      :rotate-angle-step-deg="rotateAngleStepDeg"
      :scale-multiplier-step="scaleMultiplierStep"
      @dye-input="onDyeColorInput"
      @update:dye-fill-type="onDyeFillTypeChange"
      @update:dye-fill-opacity="onDyeFillOpacityChange"
      @update:dye-fill-angle="onDyeFillAngleChange"
      @update:dye-gradient="onDyeGradientChange"
      @update:dye-gradient-stop-index="dyeGradientStopIndex = $event"
      @update:dye-texture-id="onDyeTextureIdChange"
      @dye-texture-upload="onDyeTextureUpload"
      @dye-image-upload="onDyeImageUpload"
      @confirm-shape="confirmShape"
      @clear-custom-draw="clearCustomDrawInProgress"
      @update:translate-move-step="translateMoveStep = $event"
      @update:rotate-angle-step-deg="rotateAngleStepDeg = $event"
      @update:scale-multiplier-step="scaleMultiplierStep = $event"
      v-model:boolean-op-mode="booleanOpMode"
      v-model:boolean-destructive="booleanDestructive"
      v-model:array-linear-count="arrayLinearCount"
      v-model:array-linear-spacing="arrayLinearSpacing"
      v-model:array-linear-axis="arrayLinearAxis"
      v-model:array-radial-count="arrayRadialCount"
      v-model:array-radial-angle="arrayRadialAngle"
      v-model:array-radial-axis="arrayRadialAxis"
      :radial-axis-pick-active="radialAxisPickActive"
      :radial-axis-pick-phase-hint="radialAxisPickPhaseHint"
      v-model:align-mode="alignMode"
      v-model:distribute-axis="distributeAxis"
      :align-modes="alignModesList"
      @apply-boolean="applyBooleanOperation"
      @apply-linear-array="applyLinearArray"
      @apply-radial-array="applyRadialArray"
      @apply-align="applyAlignSelected"
      @apply-distribute="applyDistributeSelected"
    />

    <PlaygroundToastStack :items="playgroundToasts" />

    <PlaygroundSideDock
      v-model:collapsed="sideDockCollapsed"
      :width="sideDockWidth"
      :outliner-nodes="outlinerDisplayNodes"
      v-model:outliner-filter="outlinerFilter"
      :selected-mesh-names="selectedMeshNames"
      :has-selection="hasSelection"
      :selected-mesh-count="selectedMeshNames.length"
      v-model:properties-tab="propertiesPanelTab"
      :adjust-panel-revision="adjustPanelRevision"
      :adjust-form="adjustForm"
      :adjust-fill-type="adjustFillType"
      :adjust-form-color-hex-display="adjustFormColorHexDisplay"
      :adjust-vertex-panel-active="adjustVertexPanelActive"
      :adjust-vertex-panel-index="adjustVertexPanelIndex"
      :polyhedron-options="polyhedronOptions"
      :operation-history="selectedShapeHistory"
      :operation-history-cursor="operationHistoryCursor"
      :scene-operation-history-length="sceneOperationHistory.length"
      :constraint-types="constraintTypesList"
      v-model:constraint-type="selectedConstraintType"
      @resize-start="onSideDockResizeStart"
      @outliner-select="onOutlinerSelectNode"
      @outliner-toggle-expand="onOutlinerToggleExpand"
      @outliner-toggle-visibility="onOutlinerToggleVisibility"
      @outliner-toggle-lock="onOutlinerToggleLock"
      @outliner-toggle-group-visibility="onOutlinerToggleGroupVisibility"
      @outliner-toggle-group-lock="onOutlinerToggleGroupLock"
      @outliner-group-context-menu="onOutlinerGroupContextMenu"
      :inline-rename-node-id="outlinerInlineRename.nodeId"
      :inline-rename-draft="outlinerInlineRename.draft"
      @update:outliner-inline-rename-draft="onOutlinerInlineRenameDraftUpdate"
      @outliner-commit-inline-rename="commitOutlinerInlineRename"
      @outliner-cancel-inline-rename="cancelOutlinerInlineRename"
      @apply-adjust-name="applyAdjustNameFromForm"
      @apply-adjust-color="applyAdjustColorFromForm"
      @apply-adjust-transform="applyAdjustTransformFromForm"
      @apply-adjust-vertex="applyAdjustVertexCoordsFromForm"
      @rebuild-adjust-shape="rebuildAdjustShapeFromForm"
      @revert-history="onRevertHistoryItem($event)"
      @revert-history-all="onRevertHistoryToStart"
      @redo-history-all="onRevertHistoryToEnd"
      @apply-constraint="applyConstraintToSelection(selectedConstraintType)"
    />

    <PlaygroundContextMenu
      :visible="groupContextMenu.visible"
      :x="groupContextMenu.x"
      :y="groupContextMenu.y"
      :items="groupContextMenu.items"
      @select="onGroupContextMenuSelect"
      @dismiss="onGroupContextMenuDismiss"
    />

    <!-- 隐藏的文件选择器：打开 zip 项目 -->
    <input
      ref="openProjectInput"
      type="file"
      accept=".zip,application/zip"
      class="project-file-input-hidden"
      @change="onOpenProjectFileSelected"
    />

    <!-- 导出为图片：格式选择对话框 -->
    <div
      v-if="exportImageDialogOpen"
      class="export-image-dialog-backdrop"
      @click.self="closeExportImageDialog"
    >
      <div class="export-image-dialog" role="dialog" aria-labelledby="export-image-title">
        <h3 id="export-image-title" class="export-image-dialog-title">导出为图片</h3>
        <p class="export-image-dialog-desc">按当前视角与光照方向，以增强光效渲染并导出。</p>
        <label class="export-image-dialog-label">
          图片格式
          <select v-model="exportImageFormat" class="export-image-dialog-select">
            <option
              v-for="fmt in exportImageFormats"
              :key="fmt.id"
              :value="fmt.id"
            >
              {{ fmt.label }}
            </option>
          </select>
        </label>
        <label class="export-image-dialog-label">
          导出质量
          <select v-model="exportImageQuality" class="export-image-dialog-select">
            <option
              v-for="q in exportImageQualityOptions"
              :key="q.id"
              :value="q.id"
            >
              {{ q.label }}
            </option>
          </select>
        </label>
        <p class="export-image-dialog-desc">
          清晰度越高导出耗时越长，但清晰度过低容易导致图片过于模糊。
        </p>
        <div class="export-image-dialog-actions">
          <button type="button" class="export-image-btn" @click="closeExportImageDialog">
            取消
          </button>
          <button
            type="button"
            class="export-image-btn export-image-btn-primary"
            :disabled="exportImageBusy"
            @click="confirmExportProjectAsImage"
          >
            {{ exportImageBusy ? "导出中…" : "导出" }}
          </button>
        </div>
      </div>
    </div>

    <!-- 保存/另存为：本地或云端选择 -->
    <div
      v-if="saveDestinationDialogOpen"
      class="export-image-dialog-backdrop"
      @click.self="closeSaveDestinationDialog"
    >
      <div class="export-image-dialog" role="dialog" aria-labelledby="save-destination-title">
        <h3 id="save-destination-title" class="export-image-dialog-title">
          {{ saveDestinationMode === "saveAs" ? "另存为" : "保存" }}
        </h3>
        <p class="export-image-dialog-desc">请选择保存位置。</p>
        <div class="save-destination-options">
          <label class="save-destination-option">
            <input
              v-model="saveDestinationPick"
              type="radio"
              name="save-destination"
              value="local"
            />
            <span>本地</span>
          </label>
          <label class="save-destination-option">
            <input
              v-model="saveDestinationPick"
              type="radio"
              name="save-destination"
              value="cloud"
            />
            <span>云端</span>
          </label>
        </div>
        <label
          v-if="saveDestinationPick === 'cloud' && saveCloudNameInputVisible"
          class="export-image-dialog-label"
        >
          项目名称
          <input
            v-model="saveCloudProjectName"
            type="text"
            class="export-image-dialog-text"
            maxlength="255"
            placeholder="请输入项目名称"
          />
        </label>
        <p v-else-if="saveDestinationPick === 'cloud' && !saveCloudNameInputVisible" class="save-destination-cloud-hint">
          将覆盖当前云端项目「{{ projectFileName || "未命名" }}」。
        </p>
        <div class="export-image-dialog-actions">
          <button type="button" class="export-image-btn" @click="closeSaveDestinationDialog">
            取消
          </button>
          <button
            type="button"
            class="export-image-btn export-image-btn-primary"
            :disabled="projectFileBusy"
            @click="confirmSaveDestinationDialog"
          >
            {{ projectFileBusy ? "保存中…" : "确认" }}
          </button>
        </div>
      </div>
    </div>

    <!-- 清屏二次确认 -->
    <div
      v-if="clearSceneDialogOpen"
      class="export-image-dialog-backdrop"
      @click.self="closeClearSceneDialog"
    >
      <div class="export-image-dialog" role="dialog" aria-labelledby="clear-scene-title">
        <h3 id="clear-scene-title" class="export-image-dialog-title">清屏</h3>
        <p class="export-image-dialog-desc">
          确认清除场景中所有形状并恢复默认状态？此操作可通过 Ctrl+Z 撤销。
        </p>
        <div class="export-image-dialog-actions">
          <button type="button" class="export-image-btn" @click="closeClearSceneDialog">
            取消
          </button>
          <button
            type="button"
            class="export-image-btn export-image-btn-danger"
            @click="confirmClearScene"
          >
            确认清屏
          </button>
        </div>
      </div>
    </div>

    <!-- 离开前未保存提示（返回首页 / 退出登录） -->
    <div
      v-if="unsavedLeaveDialogOpen"
      class="export-image-dialog-backdrop"
      @click.self="cancelUnsavedLeaveDialog"
    >
      <div class="export-image-dialog" role="dialog" aria-labelledby="unsaved-leave-title">
        <h3 id="unsaved-leave-title" class="export-image-dialog-title">
          {{ unsavedLeaveDialogTitle }}
        </h3>
        <p class="export-image-dialog-desc">当前形状未保存，是否保存？</p>
        <div class="export-image-dialog-actions">
          <button
            type="button"
            class="export-image-btn export-image-btn-primary"
            :disabled="projectFileBusy"
            @click="confirmUnsavedLeaveSave"
          >
            是
          </button>
          <button
            type="button"
            class="export-image-btn"
            :disabled="projectFileBusy"
            @click="confirmUnsavedLeaveDiscard"
          >
            否
          </button>
          <button type="button" class="export-image-btn" @click="cancelUnsavedLeaveDialog">
            取消
          </button>
        </div>
      </div>
    </div>

    <!-- 退出登录二次确认 -->
    <div
      v-if="logoutDialogOpen"
      class="export-image-dialog-backdrop"
      @click.self="closeLogoutDialog"
    >
      <div class="export-image-dialog" role="dialog" aria-labelledby="logout-title">
        <h3 id="logout-title" class="export-image-dialog-title">退出登录</h3>
        <p class="export-image-dialog-desc">
          确认退出当前账号？
        </p>
        <div class="export-image-dialog-actions">
          <button type="button" class="export-image-btn" @click="closeLogoutDialog">
            取消
          </button>
          <button
            type="button"
            class="export-image-btn export-image-btn-danger"
            @click="confirmLogout"
          >
            确认退出
          </button>
        </div>
      </div>
    </div>

    <!-- 云端打开：项目列表 -->
    <div
      v-if="cloudOpenDialogOpen"
      class="export-image-dialog-backdrop"
      @click.self="closeCloudOpenDialog"
    >
      <div class="export-image-dialog cloud-open-dialog" role="dialog" aria-labelledby="cloud-open-title">
        <h3 id="cloud-open-title" class="export-image-dialog-title">云端打开</h3>
        <p class="export-image-dialog-desc">选择要打开的项目。</p>
        <div v-if="cloudOpenLoading" class="cloud-open-loading">加载中…</div>
        <div v-else-if="!cloudProjects.length" class="cloud-open-empty">暂无云端项目</div>
        <ul v-else class="cloud-open-list">
          <li v-for="item in cloudProjects" :key="item.projectsId">
            <button
              type="button"
              class="cloud-open-item"
              :class="{ 'is-selected': cloudOpenSelectedId === item.projectsId }"
              @click="cloudOpenSelectedId = item.projectsId"
            >
              {{ item.projectsName }}
            </button>
          </li>
        </ul>
        <div class="export-image-dialog-actions">
          <button type="button" class="export-image-btn" @click="closeCloudOpenDialog">
            取消
          </button>
          <button
            type="button"
            class="export-image-btn export-image-btn-primary"
            :disabled="cloudOpenLoading || projectFileBusy || !cloudOpenSelectedId"
            @click="confirmCloudOpenProject"
          >
            {{ projectFileBusy ? "打开中…" : "打开" }}
          </button>
        </div>
      </div>
    </div>

  </div>
</template>

<script>
import {
  ArcRotateCamera,
  Color3,
  Color4,
  Engine,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  Matrix,
  PointerEventTypes,
  Quaternion,
  StandardMaterial,
  Scene,
  TransformNode,
  Vector3,
  VertexData
} from "@babylonjs/core";
import { CreateLineSystem } from "@babylonjs/core/Meshes/Builders/linesBuilder";

import { loadCurrentUser, clearSession } from "../session.js";
import {
  MAX_GLOBAL_UNDO,
  cloneCustomDrawSessionSnapshot,
  deepCloneJson
} from "../utils/playgroundGlobalHistory.js";
import { customSolidBuildMultiFaceMesh } from "../utils/customSolidMesh.js";
import {
  VISIBILITY_TOOL_GHOST_ALPHA,
  WORLD_AXIS_HALF_EXTENT,
  CUSTOM_DRAW_GRID_STEP,
  CUSTOM_DRAW_Z_AXIS_STEP,
  CUSTOM_DRAW_GRID_HALF_CELLS,
  CUSTOM_DRAW_Z_RAY_MIN,
  CUSTOM_DRAW_Z_RAY_MAX,
  CUSTOM_DRAW_TICK_HALF,
  CUSTOM_DRAW_PREVIEW_SPHERE_DIAM,
  CUSTOM_DRAW_PLANE_Z_EPS,
  CUSTOM_DRAW_CLICK_DRAG_THRESHOLD_SQ,
  CUSTOM_SOLID_COPLANAR_TOLERANCE,
  TRANSLATE_VERTEX_HANDLE_DIAM,
  MIRROR_GIZMO_PLANE_SIZE,
  MIRROR_GIZMO_CORNER_CUBE_SIZE,
  MIRROR_GIZMO_LAYOUT_VERSION,
  CAMERA_MIN_RADIUS,
  CAMERA_KEYBOARD_PAN_SPEED_FACTOR,
  CAMERA_KEYBOARD_PAN_REFERENCE_RADIUS,
  CAMERA_KEYBOARD_PAN_MIN_RADIUS_SCALE,
  CAMERA_FOCUS_ANIM_DURATION_MS,
  CAMERA_INITIAL_ALPHA,
  CAMERA_INITIAL_BETA,
  CAMERA_INITIAL_RADIUS,
  CAMERA_INITIAL_TARGET
} from "../constants/playgroundConstants.js";
import {
  getShapeLocalVertices,
  writeShapeLocalVerticesToSpec,
  rebuildShapeMeshFromLocalVertices,
  shapeHasEditableVertices
} from "../utils/shapeVertexEdit.js";
import { DEFAULT_PLAYGROUND_TOOL_GROUPS } from "../constants/playgroundToolGroups.js";
import { PLAYGROUND_POLYHEDRON_OPTIONS } from "../constants/playgroundPolyhedronOptions.js";
import { hexToColor3, color3ToHex, formatHexDisplay } from "../utils/colorUtils.js";
import { isUserShapeMesh } from "../utils/playgroundMeshFilter.js";
import { rebuildBooleanMeshFromSpec } from "../utils/shapeBooleanOps.js";
import * as shapeMaterialUtil from "../utils/shapeMaterial.js";
import {
  readFillSettingsFromSpec,
  writeFillSettingsToSpec
} from "../utils/shapeFillMaterial.js";
import {
  FILL_TYPE_SOLID,
  createDefaultGradientSpec,
  DEFAULT_FILL_OPACITY,
  DEFAULT_FILL_ANGLE,
  normalizeFillType,
  normalizeFillAngle,
  FILL_TYPE_TEXTURE,
  FILL_TYPE_IMAGE
} from "../constants/shapeFillTypes.js";
import { CUSTOM_TEXTURE_ID } from "../constants/builtinTextures.js";
import {
  getMeshAabbCenterWorld,
  mirrorMeshAcrossPlane as mirrorMeshAcrossPlaneUtil
} from "../utils/mirrorMesh.js";
import { markRaw } from "vue";
import PlaygroundToolbar from "../components/playground/PlaygroundToolbar.vue";
import PlaygroundToolDetails from "../components/playground/PlaygroundToolDetails.vue";
import PlaygroundMenuBar from "../components/playground/PlaygroundMenuBar.vue";
import PlaygroundSideDock from "../components/playground/PlaygroundSideDock.vue";
import PlaygroundToastStack from "../components/playground/PlaygroundToastStack.vue";
import PlaygroundContextMenu from "../components/playground/PlaygroundContextMenu.vue";
import {
  playgroundToastData,
  playgroundToastMethods
} from "../composables/playground/usePlaygroundToast.js";
import {
  playgroundSceneFeaturesData,
  playgroundSceneFeaturesMethods,
  ALIGN_MODES,
  CONSTRAINT_TYPES
} from "../composables/playground/usePlaygroundSceneFeatures.js";
import {
  createOperationMeta,
  OPERATION_TYPE_LABELS
} from "../utils/shapeOperationHistory.js";
import {
  buildHslDocument,
  createProjectZip,
  parseProjectZip,
  downloadBlob,
  defaultProjectZipName
} from "../utils/hslProjectFile.js";
import {
  exportSceneToImageBlob,
  EXPORT_IMAGE_FORMATS,
  defaultExportImageFileName,
  pickImageSaveDestination,
  writeImageBlobToFileHandle,
  invalidateExportRenderCache
} from "../utils/canvasSceneExport.js";
import {
  EXPORT_QUALITY_PRESETS,
  EXPORT_QUALITY_HIGH
} from "../constants/exportRenderConstants.js";
import {
  buildPrimitiveShapeMesh,
  buildPrimitiveShapeSpecFields,
  defaultPrimitiveShapeParams,
  getPrimitiveGeomKey,
  getPrimitivePlacementOffset,
  allocatePrimitiveShapeName,
  inferPrimitiveKindFromSpec,
  hydratePrimitiveParamsToTarget,
  isPrimitiveShapeKind,
  pickPrimitiveParams,
  REBUILDABLE_SHAPE_KINDS
} from "../utils/shapePrimitiveBuilders.js";
import {
  listCloudProjects,
  createCloudProject,
  updateCloudProjectFile,
  downloadCloudProjectFile
} from "../api/projects.js";

export default {
  name: "PlaygroundPage",
  components: {
    PlaygroundToolbar,
    PlaygroundToolDetails,
    PlaygroundMenuBar,
    PlaygroundSideDock,
    PlaygroundToastStack,
    PlaygroundContextMenu
  },
  data() {
    return {
      ...playgroundToastData(),
      ...playgroundSceneFeaturesData(),
      selectedConstraintType: "equal-width",
      engine: null,
      scene: null,
      camera: null,
      mainLight: null,
      meshIndex: 0,
      pointerObserver: null,
      selectedMeshNames: [],
      hoveredMeshName: null,
      deletePressCandidateName: null,
      translateGizmoRoot: null,
      translateAxisMap: {},
      translateAxisMaterials: {},
      hoveredTranslateAxis: null,
      translateDragState: null,
      /**
       * 自定义形状端点平移状态：0 未选中 / 1 普通平移 / 2 端点平移
       * 仅当平移工具 + 单选可编辑自定义形状时可为 1 或 2
       */
      customShapeVertexTranslateState: 0,
      /** 平移工具：当前选中的几何端点（状态 2） */
      translateVertexTarget: null,
      translateVertexHandleMeshes: [],
      translateVertexHandleMaterial: null,
      /** 当前端点手柄绑定的形状名；换选时需强制重建 */
      translateVertexHandlesOwnerMesh: null,
      translateVertexHandleSerial: 0,
      hoveredTranslateVertexKey: null,
      /** 端点小球按下待拖（移动超过阈值后才进入拖动，避免点击即卡住） */
      translateVertexPressCandidate: null,
      rotateGizmoRoot: null,
      rotateAxisMap: {},
      rotateAxisMaterials: {},
      hoveredRotateAxis: null,
      rotateDragState: null,
      scaleGizmoRoot: null,
      scaleAxisMap: {},
      scaleAxisMaterials: {},
      hoveredScaleAxis: null,
      scaleDragState: null,
      mirrorGizmoRoot: null,
      mirrorPlaneMeshes: {},
      mirrorPlaneMaterials: {},
      hoveredMirrorPlane: null,
      lightDirection: new Vector3(0, 1, 0),
      lightGizmoRoot: null,
      lightAxisMap: {},
      lightAxisMaterials: {},
      hoveredLightAxis: null,
      lightDragState: null,
      lightRayMesh: null,
      lightDirectionDotMesh: null,
      dyeToolColor: "#64748b",
      /** 染色工具：填充类型与相关参数 */
      dyeFillType: FILL_TYPE_SOLID,
      dyeFillOpacity: DEFAULT_FILL_OPACITY,
      dyeFillAngle: DEFAULT_FILL_ANGLE,
      dyeGradient: createDefaultGradientSpec(),
      dyeGradientStopIndex: 0,
      dyeTextureId: "wood",
      dyeTextureUrl: "",
      dyeTextureWidth: 0,
      dyeTextureHeight: 0,
      dyeImageUrl: "",
      dyeImageWidth: 0,
      dyeImageHeight: 0,
      /** 同步选中形状填充设置时跳过写回 */
      dyeFillSyncLock: false,
      adjustForm: {
        meshName: "",
        posX: 0,
        posY: 0,
        posZ: 0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
        color: "#64748b",
        shapeKind: "unknown",
        boxW: 1,
        boxH: 1,
        boxD: 1,
        sphereRadius: 0.5,
        ellipsoidRx: 0.5,
        ellipsoidRy: 0.5,
        ellipsoidRz: 0.8,
        polyType: 0,
        polySize: 1,
        ...defaultPrimitiveShapeParams(),
        /** 调整工具：当前选中几何端点的局部坐标（相对形状原点） */
        vertexLocalX: 0,
        vertexLocalY: 0,
        vertexLocalZ: 0
      },
      adjustPanelRevision: 0,
      zoomUpdateTimer: null,
      /** WASD 视角平移：按住期间在渲染循环中持续平移 */
      cameraPanKeys: { w: false, a: false, s: false, d: false },
      /** WASD 与其他键冲突时锁定，直至全部按键松开 */
      cameraKeyboardLocked: false,
      /** 中键聚焦：target 平滑过渡动画状态 */
      cameraTargetFocusAnim: null,
      /** 恢复视角：相机参数平滑过渡动画状态 */
      cameraViewResetAnim: null,
      activeToolId: null,
      isDragSelecting: false,
      /** 刚从隐藏/显示工具切到框选时保持幽灵显示并可点选隐藏体 */
      marqueeAfterVisibility: false,
      dragStart: { x: 0, y: 0 },
      dragCurrent: { x: 0, y: 0 },
      /** 标题栏：收起工具细节内容区，仅保留标题条 */
      toolDetailsCollapsed: false,
      /** 画布设置：初始平面（地面） */
      canvasShowGround: true,
      /** 世界坐标轴调试显示 */
      canvasShowAxes: false,
      /** XZ 平面参考网格 */
      canvasShowGrid: false,
      worldAxesMesh: null,
      sceneGridMesh: null,
      currentUser: null,
      shapePlacementMode: false,
      /** 放置模式：'plane' 在 z=0 上选 (x,y)；'height' 沿世界 Z 取 z */
      addShapePlacementSubStep: "plane",
      addShapePlacementPendingX: 0,
      addShapePlacementPendingY: 0,
      addShapePlacementGridPatchMesh: null,
      addShapePlacementZRayMesh: null,
      addShapePlacementPreviewSphere: null,
      addShapePlacementLeftButtonDown: false,
      addShapePlacementLeftDownClientX: 0,
      addShapePlacementLeftDownClientY: 0,
      addShapePlacementLeftDragBeyondThreshold: false,
      /** 预览用半透明网格，metadata.isAddShapeGhost */
      addShapeGhostMesh: null,
      addShapeGhostGeomKey: "",
      shapeForm: {
        kind: "cube",
        boxW: 1,
        boxH: 1,
        boxD: 1,
        sphereRadius: 0.5,
        ellipsoidRx: 0.5,
        ellipsoidRy: 0.5,
        ellipsoidRz: 0.8,
        polyType: 0,
        polySize: 1,
        ...defaultPrimitiveShapeParams(),
        posX: 0,
        posY: 1,
        posZ: 0,
        color: "#64748b"
      },
      polyhedronOptions: PLAYGROUND_POLYHEDRON_OPTIONS,
      /** 自定义形状：'plane' 在 z=0 上选格点 (x,y)；'height' 沿世界 Z 取 z */
      customDrawSubStep: "plane",
      /** 已锁定的折线端点（世界坐标） */
      customDrawVertices: [],
      /** 撤销栈：操作前的状态快照 */
      customDrawUndoStack: [],
      /** 重做栈 */
      customDrawRedoStack: [],
      /** 竖直段：当前锁定的 x、y（z=0 平面内） */
      customDrawPendingX: 0,
      customDrawPendingY: 0,
      customDrawGridPatchMesh: null,
      customDrawZRayMesh: null,
      customDrawPreviewSphere: null,
      customDrawPathPreviewMesh: null,
      /** 左键是否处于按下（用于区分单击与拖动） */
      customDrawLeftButtonDown: false,
      /** 左键按下时的 client 坐标 */
      customDrawLeftDownClientX: 0,
      customDrawLeftDownClientY: 0,
      /** 自按下后是否已超过拖动阈值（超过则本次松开不锁定） */
      customDrawLeftDragBeyondThreshold: false,
      /** 全局撤销/重做（场景形状、光照、选择等；与自定义形状内部栈独立） */
      globalUndoStack: [],
      globalRedoStack: [],
      /** 恢复全局快照时禁止再次压栈 */
      globalHistoryLock: false,
      /** 建模剪贴板：选中形状的序列化副本（内存内，非系统剪贴板） */
      internalClipboardRecords: [],
      /** 当前项目是否从未保存过（新画布） */
      projectIsNew: true,
      /** 当前项目存储类型：local | cloud */
      projectStorageKind: null,
      /** 云端项目 ID（projects_id） */
      projectCloudId: "",
      /** 当前打开/保存的项目文件名（不含路径） */
      projectFileName: "",
      /** File System Access API 文件句柄（支持时用于直接覆盖保存） */
      projectFileHandle: null,
      /** 保存/另存为：本地或云端选择弹窗 */
      saveDestinationDialogOpen: false,
      saveDestinationMode: "save",
      /** 保存位置：local | cloud */
      saveDestinationPick: "local",
      saveCloudProjectName: "",
      /** 清屏确认弹窗 */
      clearSceneDialogOpen: false,
      /** 退出登录确认弹窗 */
      logoutDialogOpen: false,
      /** 离开前未保存确认（返回首页 / 退出登录） */
      unsavedLeaveDialogOpen: false,
      /** 保存成功后执行的离开动作：home | logout */
      pendingLeaveAction: null,
      /** 云端打开弹窗 */
      cloudOpenDialogOpen: false,
      cloudProjects: [],
      cloudOpenLoading: false,
      cloudOpenSelectedId: "",
      /** 导出图片对话框 */
      exportImageDialogOpen: false,
      exportImageFormat: "png",
      exportImageQuality: EXPORT_QUALITY_HIGH,
      exportImageQualityOptions: EXPORT_QUALITY_PRESETS,
      exportImageBusy: false,
      exportImageFormats: EXPORT_IMAGE_FORMATS,
      /** 文件操作进行中，避免重复触发 */
      projectFileBusy: false,
      /** 平移工具：沿轴移动时的对齐步长（世界单位） */
      translateMoveStep: 0.5,
      /** 旋转工具：累计转角按该角度（度）取整 */
      rotateAngleStepDeg: 45,
      /** 缩放工具：相对拖拽起点倍率的对齐步长（如 0.1 → 1.0、1.1…） */
      scaleMultiplierStep: 0.1,
      toolGroups: DEFAULT_PLAYGROUND_TOOL_GROUPS
    };
  },
  computed: {
    alignModesList() {
      return ALIGN_MODES;
    },
    constraintTypesList() {
      return CONSTRAINT_TYPES;
    },
    outlinerDisplayNodes() {
      return this.getOutlinerFlatList().map((node) => this.enrichOutlinerDisplayNode(node));
    },
    selectedShapeHistory() {
      return this.getSelectedShapeHistory();
    },
    displayNickname() {
      return this.currentUser?.userName ?? "未登录";
    },
    unsavedLeaveDialogTitle() {
      return this.pendingLeaveAction === "logout" ? "退出登录" : "返回首页";
    },
    isAdmin() {
      return this.currentUser?.character === "admin";
    },
    hasSelection() {
      return this.selectedMeshNames.length > 0;
    },
    isDeleteHoverMode() {
      return this.activeToolId === "delete" && !this.hasSelection;
    },
    isAddShapePlacementMode() {
      return this.activeToolId === "add-shape" && this.shapePlacementMode;
    },
    addShapePlacementPhaseHint() {
      if (!this.isAddShapePlacementMode) {
        return "";
      }
      if (this.addShapePlacementSubStep === "plane") {
        return "当前步骤：在 z=0 平面上取格点 (x, y)（左键确认）。";
      }
      return "当前步骤：沿世界 Z 方向取 z（左键确认并在该点生成形状）。";
    },
    isCustomDrawTool() {
      return this.activeToolId === "custom-draw";
    },
    customDrawPhaseHint() {
      if (!this.isCustomDrawTool) {
        return "";
      }
      if (this.customDrawSubStep === "plane") {
        return "当前步骤：在 z=0 平面上取格点 (x, y)（左键确认）。";
      }
      return "当前步骤：沿世界 Z 方向取 z（左键确认）；至少 3 个端点后按 Enter 闭合。";
    },
    radialAxisPickPhaseHint() {
      if (!this.radialAxisPickActive) {
        return "";
      }
      const endpoint = this.radialAxisPickPoints.length + 1;
      if (this.radialAxisPickSubStep === "plane") {
        return `拾取旋转轴第 ${endpoint} 点：在 z=0 平面选 (x, y)（左键确认）。`;
      }
      return `拾取旋转轴第 ${endpoint} 点：沿竖线选高度（左键确认）。`;
    },
    dyeToolColorHexDisplay() {
      return formatHexDisplay(this.dyeToolColor);
    },
    addShapeColorHexDisplay() {
      return formatHexDisplay(this.shapeForm?.color);
    },
    marqueeRectStyle() {
      const x1 = this.dragStart.x;
      const y1 = this.dragStart.y;
      const x2 = this.dragCurrent.x;
      const y2 = this.dragCurrent.y;
      return {
        left: `${Math.min(x1, x2)}px`,
        top: `${Math.min(y1, y2)}px`,
        width: `${Math.abs(x2 - x1)}px`,
        height: `${Math.abs(y2 - y1)}px`
      };
    },
    /** 隐藏显示、添加形状、染色、平移/旋转/缩放步长等有可调细节 */
    hasActiveToolDetails() {
      return (
        this.activeToolId === "add-shape" ||
        this.activeToolId === "custom-draw" ||
        this.activeToolId === "color" ||
        this.activeToolId === "translate" ||
        this.activeToolId === "rotate" ||
        this.activeToolId === "scale" ||
        this.activeToolId === "boolean" ||
        this.activeToolId === "array-align"
      );
    },
    activeToolDetailsTitle() {
      const titles = {
        color: "染色",
        "add-shape": "添加形状",
        "custom-draw": "自定义形状",
        translate: "平移",
        rotate: "旋转",
        scale: "缩放",
        boolean: "布尔运算",
        "array-align": "排列"
      };
      return titles[this.activeToolId] || "工具细节";
    },
    adjustFormColorHexDisplay() {
      return formatHexDisplay(this.adjustForm?.color);
    },
    /** 当前选中形状的填充类型（属性面板中不展示，仅控制颜色框可见性） */
    adjustFillType() {
      if (this.selectedMeshNames.length !== 1 || !this.scene) {
        return FILL_TYPE_SOLID;
      }
      const mesh = this.getMeshByName(this.selectedMeshNames[0]);
      return normalizeFillType(mesh?.metadata?.shapeSpec?.fillType);
    },
    /** 已选中自定义形状端点时，在属性面板显示坐标编辑 */
    adjustVertexPanelActive() {
      return (
        this.customShapeVertexTranslateState === 2 &&
        !!this.translateVertexTarget
      );
    },
    adjustVertexPanelIndex() {
      const idx = Number(this.translateVertexTarget?.vertexIndex);
      return Number.isFinite(idx) ? idx : -1;
    },
    /** 云端保存时是否显示项目名称输入框 */
    saveCloudNameInputVisible() {
      if (this.saveDestinationMode === "saveAs") {
        return true;
      }
      return !(this.projectStorageKind === "cloud" && this.projectCloudId);
    }
  },
  mounted() {
    this.currentUser = loadCurrentUser();
    this.pressedKeyboardCodes = new Set();
    this.initScene();
    window.addEventListener("keydown", this.onPlaygroundKeydown);
    window.addEventListener("keyup", this.onPlaygroundKeyup);
    window.addEventListener("blur", this.onPlaygroundWindowBlur);
  },
  watch: {
    selectedMeshNames: {
      handler() {
        if (this.activeToolId === "color") {
          this.syncDyeFillFromSelection();
        }
        if (this.selectedMeshNames.length === 1) {
          this.$nextTick(() => {
            this.hydrateAdjustFormFromSelection();
            if (this.shouldShowShapeVertexHandles()) {
              this.refreshShapeVertexHandleSession();
            }
          });
        } else if (!this.shouldShowShapeVertexHandles()) {
          this.teardownShapeVertexHandleSession();
        }
      },
      deep: true
    },
    activeToolId(id, oldId) {
      if (id !== oldId) {
        this.toolDetailsCollapsed = false;
      }
      if (oldId === "array-align" && id !== "array-align") {
        this.cancelRadialAxisPick?.();
      }
      if (id !== "add-shape") {
        this.disposeAddShapeGhost();
        this.clearAddShapePlacementInProgress();
        this.shapePlacementMode = false;
      }
      if (oldId === "translate" && id !== "translate") {
        this.teardownTranslateGizmo();
        if (this.shouldShowShapeVertexHandles()) {
          this.refreshShapeVertexHandleSession();
        } else {
          this.teardownShapeVertexHandleSession();
        }
        this.ensureCameraControl();
      }
      if (id === "translate" && oldId !== "translate") {
        this.$nextTick(() => {
          if (this.activeToolId === "translate") {
            this.refreshShapeVertexHandleSession();
            this.ensureCameraControl();
          }
        });
      }
    },
    shapePlacementMode(on) {
      if (!on) {
        this.disposeAddShapeGhost();
        this.clearAddShapePlacementInProgress();
      }
    },
    arrayRadialAxis(axis) {
      if (axis !== "custom") {
        this.cancelRadialAxisPick?.();
      }
    },
    shapeForm: {
      deep: true,
      handler() {
        if (this.activeToolId !== "add-shape" || !this.shapePlacementMode) {
          return;
        }
        const nextKey = this.getShapeFormGeomKey();
        if (nextKey !== this.addShapeGhostGeomKey) {
          this.invalidateAddShapeGhostGeometry();
        } else if (this.addShapeGhostMesh && !this.addShapeGhostMesh.isDisposed()) {
          this.applyGhostShapeMaterial(this.addShapeGhostMesh, this.shapeForm.color);
        }
      }
    }
  },
  beforeUnmount() {
    window.removeEventListener("keydown", this.onPlaygroundKeydown);
    window.removeEventListener("keyup", this.onPlaygroundKeyup);
    window.removeEventListener("blur", this.onPlaygroundWindowBlur);
    window.removeEventListener("resize", this.onResize);
    const canvas = this.$refs.renderCanvas;
    if (canvas) {
      canvas.removeEventListener("wheel", this.handleCanvasWheel);
    }
    if (this.zoomUpdateTimer) {
      window.clearTimeout(this.zoomUpdateTimer);
      this.zoomUpdateTimer = null;
    }
    if (this.pointerObserver && this.scene) {
      this.scene.onPointerObservable.remove(this.pointerObserver);
      this.pointerObserver = null;
    }
    this.pressedKeyboardCodes = null;
    this.cameraTargetFocusAnim = null;
    this.cameraViewResetAnim = null;
    this.disposeAddShapeGhost();
    this.resetCustomShapeVertexTranslateToState0();
    this.disposeCustomDrawVisuals();
    if (this.worldAxesMesh) {
      this.worldAxesMesh.dispose();
      this.worldAxesMesh = null;
    }
    if (this.scene) {
      this.scene.dispose();
      this.scene = null;
    }
    this.sceneGridMesh = null;
    if (this.engine) {
      this.engine.dispose();
      this.engine = null;
    }
  },
  methods: {
    initScene() {
      const canvas = this.$refs.renderCanvas;
      this.engine = new Engine(canvas, true);
      this.scene = new Scene(this.engine);
      this.scene.clearColor = new Color4(0.93, 0.96, 1, 1);

      this.camera = new ArcRotateCamera(
        "main-camera",
        CAMERA_INITIAL_ALPHA,
        CAMERA_INITIAL_BETA,
        CAMERA_INITIAL_RADIUS,
        new Vector3(
          CAMERA_INITIAL_TARGET.x,
          CAMERA_INITIAL_TARGET.y,
          CAMERA_INITIAL_TARGET.z
        ),
        this.scene
      );
      this.configureCameraLimits();
      this.attachCameraControls(canvas);

      const mainLight = new HemisphericLight("main-light", new Vector3(0, 1, 0), this.scene);
      this.mainLight = mainLight;
      this.lightDirection = mainLight.direction.clone().normalize();
      const ground = MeshBuilder.CreateGround(
        "ground",
        { width: 24, height: 24, subdivisions: 2 },
        this.scene
      );
      /** 单面网格从下方看时背面被剔除会透出背景；双面 + 自发光白，任意视角均为白色 */
      const groundMat = new StandardMaterial("ground-plane-mat", this.scene);
      groundMat.diffuseColor = new Color3(1, 1, 1);
      groundMat.emissiveColor = new Color3(1, 1, 1);
      groundMat.specularColor = new Color3(0, 0, 0);
      groundMat.backFaceCulling = false;
      groundMat.disableLighting = true;
      ground.material = groundMat;

      this.sceneGridMesh = this.createSceneGridMesh();

      this.pointerObserver = this.scene.onPointerObservable.add(
        (pointerInfo) => {
          this.handlePointerEvent(pointerInfo);
        }
      );

      this.engine.runRenderLoop(() => {
        if (this.scene) {
          this.applyCameraKeyboardPan();
          this.updateCameraTargetFocusAnimation();
          this.updateCameraViewResetAnimation();
          this.scene.render();
        }
      });

      canvas.addEventListener("wheel", (e) => this.handleCanvasWheel(e), { passive: true });
      window.addEventListener("resize", this.onResize);
      this.syncSceneHierarchyFromMeshes();
      this.initTouchViewport(canvas);
      this.seedInitialGlobalHistory();
    },
    /** 挂载相机输入：仅右键旋转，禁用左键/中键拖动；滚轮缩放保留 */
    attachCameraControls(canvas) {
      if (!this.camera || !canvas) {
        return;
      }
      this.camera.detachControl();
      // panningMouseButton = -1 表示无鼠标按键触发平移
      this.camera.attachControl(canvas, true, false, -1);
      const pointers = this.camera.inputs.attached.pointers;
      if (pointers) {
        pointers.buttons = [2];
      }
    },
    /** 中键按下：平滑将轨道相机焦点移至指针下方形状 */
    focusCameraTargetOnShapeUnderPointer(pointerInfo) {
      if (!this.camera) {
        return;
      }
      const mesh = this.pickTopShapeMesh(pointerInfo?.pickInfo);
      if (!mesh) {
        return;
      }
      const pickedPoint = pointerInfo?.pickInfo?.pickedPoint;
      if (pickedPoint) {
        this.startCameraTargetFocusAnimation(pickedPoint);
        return;
      }
      mesh.computeWorldMatrix(true);
      this.startCameraTargetFocusAnimation(
        mesh.getBoundingInfo().boundingBox.centerWorld
      );
    },
    /** 启动相机 target 平滑聚焦（ease-out，总时长 0.5s） */
    startCameraTargetFocusAnimation(targetPoint) {
      if (!this.camera || !targetPoint) {
        return;
      }
      this.cameraTargetFocusAnim = {
        from: this.camera.target.clone(),
        to: targetPoint.clone(),
        startMs: performance.now(),
        durationMs: CAMERA_FOCUS_ANIM_DURATION_MS
      };
    },
    /** 每帧更新相机 target 聚焦动画 */
    updateCameraTargetFocusAnimation() {
      const anim = this.cameraTargetFocusAnim;
      if (!anim || !this.camera) {
        return;
      }
      const elapsed = performance.now() - anim.startMs;
      const progress = Math.min(1, elapsed / anim.durationMs);
      // ease-out cubic：由快至慢
      const eased = 1 - Math.pow(1 - progress, 3);
      Vector3.LerpToRef(anim.from, anim.to, eased, this.camera.target);
      if (progress >= 1) {
        this.camera.target.copyFrom(anim.to);
        this.cameraTargetFocusAnim = null;
      }
    },
    /** 将视角平滑恢复到场景初始状态 */
    resetCameraView() {
      if (!this.camera) {
        return;
      }
      this.cameraTargetFocusAnim = null;
      this.clearCameraPanKeys();
      this.camera.inertialPanningX = 0;
      this.camera.inertialPanningY = 0;
      this.cameraViewResetAnim = {
        fromAlpha: this.camera.alpha,
        fromBeta: this.camera.beta,
        fromRadius: this.camera.radius,
        fromTarget: this.camera.target.clone(),
        toAlpha: CAMERA_INITIAL_ALPHA,
        toBeta: CAMERA_INITIAL_BETA,
        toRadius: CAMERA_INITIAL_RADIUS,
        toTarget: new Vector3(
          CAMERA_INITIAL_TARGET.x,
          CAMERA_INITIAL_TARGET.y,
          CAMERA_INITIAL_TARGET.z
        ),
        startMs: performance.now(),
        durationMs: CAMERA_FOCUS_ANIM_DURATION_MS
      };
    },
    /** 每帧更新恢复视角动画 */
    updateCameraViewResetAnimation() {
      const anim = this.cameraViewResetAnim;
      if (!anim || !this.camera) {
        return;
      }
      const elapsed = performance.now() - anim.startMs;
      const progress = Math.min(1, elapsed / anim.durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const cam = this.camera;
      cam.alpha = anim.fromAlpha + (anim.toAlpha - anim.fromAlpha) * eased;
      cam.beta = anim.fromBeta + (anim.toBeta - anim.fromBeta) * eased;
      cam.radius = anim.fromRadius + (anim.toRadius - anim.fromRadius) * eased;
      Vector3.LerpToRef(anim.fromTarget, anim.toTarget, eased, cam.target);
      if (progress >= 1) {
        cam.alpha = anim.toAlpha;
        cam.beta = anim.toBeta;
        cam.radius = anim.toRadius;
        cam.target.copyFrom(anim.toTarget);
        this.clampCameraToLimits();
        this.cameraViewResetAnim = null;
      }
    },
    /** 框选工具是否处于 Ctrl 多选模式 */
    isMarqueeMultiSelectActive(evt) {
      return !!(evt && (evt.ctrlKey || evt.metaKey));
    },
    /** 是否为 WASD 平移键（物理键位） */
    isCameraPanKeyCode(code) {
      return code === "KeyW" || code === "KeyA" || code === "KeyS" || code === "KeyD";
    },
    /** 是否为 Ctrl / Meta / Alt / Shift 修饰键（物理键位） */
    isPlaygroundModifierKeyCode(code) {
      return (
        code === "ControlLeft" ||
        code === "ControlRight" ||
        code === "MetaLeft" ||
        code === "MetaRight" ||
        code === "AltLeft" ||
        code === "AltRight" ||
        code === "ShiftLeft" ||
        code === "ShiftRight"
      );
    },
    /** 当前按键是否带有 Ctrl / Meta / Alt（用于快捷键，不含 Shift） */
    isPlaygroundShortcutModifierHeld(evt) {
      return !!(evt && (evt.ctrlKey || evt.metaKey || evt.altKey));
    },
    /** 该按键不应触发 WASD 冲突锁定 */
    shouldSuppressCameraPanConflict(evt, code) {
      return (
        this.isPlaygroundModifierKeyCode(code) ||
        this.isPlaygroundShortcutModifierHeld(evt) ||
        evt.shiftKey
      );
    },
    /** 是否有 WASD 处于按住状态 */
    isCameraPanKeyHeld() {
      const keys = this.cameraPanKeys;
      return keys.w || keys.a || keys.s || keys.d;
    },
    /** 物理键码映射到 WASD 状态字段 */
    mapPanCodeToKey(code) {
      if (code === "KeyW") {
        return "w";
      }
      if (code === "KeyA") {
        return "a";
      }
      if (code === "KeyS") {
        return "s";
      }
      if (code === "KeyD") {
        return "d";
      }
      return null;
    },
    /** 是否允许 WASD 平移视角 */
    canUseCameraKeyboardPan() {
      return !!(
        this.camera &&
        !this.cameraKeyboardLocked &&
        !this.isAnyTransformDragging() &&
        this.activeToolId !== "custom-draw" &&
        !this.isPlaygroundTypingTarget(document.activeElement)
      );
    },
    /** 是否应拦截一切键盘快捷键（平移冲突锁或输入框聚焦） */
    isPlaygroundKeyboardBlocked() {
      return this.cameraKeyboardLocked || this.isPlaygroundTypingTarget(document.activeElement);
    },
    /** WASD 与其他键冲突：锁定键盘直至全部松开 */
    activateCameraKeyboardLock() {
      this.cameraKeyboardLocked = true;
      this.clearCameraPanKeys();
    },
    /** 清空 WASD 平移按键状态 */
    clearCameraPanKeys() {
      this.cameraPanKeys.w = false;
      this.cameraPanKeys.a = false;
      this.cameraPanKeys.s = false;
      this.cameraPanKeys.d = false;
    },
    /**
     * 计算 WASD 平移的速度比例：拉远时随 radius 增大，拉近时在参考半径与下限半径间平滑过渡，
     * 避免贴近缩放上限时速度被 radius/参考值 压回加速前的水平。
     */
    getCameraKeyboardPanRadiusScale(radius) {
      const r = Math.max(radius, CAMERA_MIN_RADIUS);
      const ref = CAMERA_KEYBOARD_PAN_REFERENCE_RADIUS;
      if (r >= ref) {
        return r / ref;
      }
      const span = ref - CAMERA_MIN_RADIUS;
      if (span <= 0) {
        return CAMERA_KEYBOARD_PAN_MIN_RADIUS_SCALE;
      }
      const t = (r - CAMERA_MIN_RADIUS) / span;
      return (
        CAMERA_KEYBOARD_PAN_MIN_RADIUS_SCALE +
        t * (1 - CAMERA_KEYBOARD_PAN_MIN_RADIUS_SCALE)
      );
    },
    /** 每帧根据 WASD 状态平移视角；速度随相机距离等比缩放 */
    applyCameraKeyboardPan() {
      if (!this.canUseCameraKeyboardPan()) {
        return;
      }
      const keys = this.cameraPanKeys;
      if (!keys.w && !keys.a && !keys.s && !keys.d) {
        return;
      }
      const pointers = this.camera.inputs?.attached?.pointers;
      const sens = pointers?.panningSensibility ?? 1000;
      if (!sens) {
        return;
      }
      const radius = this.camera.radius || CAMERA_KEYBOARD_PAN_REFERENCE_RADIUS;
      const radiusScale = this.getCameraKeyboardPanRadiusScale(radius);
      const step = (CAMERA_KEYBOARD_PAN_SPEED_FACTOR / sens) * radiusScale;
      if (keys.a) {
        this.camera.inertialPanningX -= step;
      }
      if (keys.d) {
        this.camera.inertialPanningX += step;
      }
      if (keys.w) {
        this.camera.inertialPanningY += step;
      }
      if (keys.s) {
        this.camera.inertialPanningY -= step;
      }
    },
    /** 配置轨道相机缩放限制，避免滚轮穿靶 */
    configureCameraLimits() {
      if (!this.camera) {
        return;
      }
      this.camera.lowerRadiusLimit = CAMERA_MIN_RADIUS;
      this.camera.upperRadiusLimit = null;
      this.camera.lowerBetaLimit = null;
      this.camera.upperBetaLimit = null;
      this.camera.allowUpsideDown = true;
      this.clampCameraToLimits();
    },
    /** 将当前相机距离钳制在允许范围内（加载项目后亦需调用） */
    clampCameraToLimits() {
      if (!this.camera) {
        return;
      }
      const cam = this.camera;
      const minR = cam.lowerRadiusLimit ?? CAMERA_MIN_RADIUS;
      cam.radius = Math.max(minR, cam.radius);
    },
    /** 初始化全局撤销栈基准快照 */
    seedInitialGlobalHistory() {
      this.globalUndoStack = [{ snapshot: this.captureGlobalSnapshot() }];
      this.globalRedoStack = [];
      this.sceneOperationHistory = [];
      this.operationHistoryCursor = -1;
    },
    /** 将形状网格序列化为可 JSON 化的记录 */
    serializeShapeMesh(mesh) {
      const meta = mesh.metadata || {};
      const spec = meta.shapeSpec ? deepCloneJson(meta.shapeSpec) : null;
      const rec = {
        name: mesh.name,
        position: { x: mesh.position.x, y: mesh.position.y, z: mesh.position.z },
        scaling: { x: mesh.scaling.x, y: mesh.scaling.y, z: mesh.scaling.z },
        shapeSpec: spec,
        userHidden: meta.userHidden,
        userLocked: meta.userLocked,
        operationHistory: meta.operationHistory ? deepCloneJson(meta.operationHistory) : undefined,
        constraints: meta.constraints ? deepCloneJson(meta.constraints) : undefined
      };
      if (mesh.rotationQuaternion) {
        const q = mesh.rotationQuaternion;
        rec.rotationQuaternion = { x: q.x, y: q.y, z: q.z, w: q.w };
      } else {
        rec.rotation = {
          x: mesh.rotation.x,
          y: mesh.rotation.y,
          z: mesh.rotation.z
        };
      }
      return rec;
    },
    /** 从记录重建形状网格 */
    rebuildShapeFromRecord(rec) {
      if (!this.scene || !rec?.name) {
        return null;
      }
      const scene = this.scene;
      const spec = rec.shapeSpec || {};
      const kind = spec.kind;
      const color =
        typeof spec.color === "string" && spec.color.startsWith("#")
          ? spec.color
          : "#64748b";
      const metaBase = {};
      if (rec.userHidden === true || rec.userHidden === false) {
        metaBase.userHidden = rec.userHidden;
      }
      if (rec.userLocked === true || rec.userLocked === false) {
        metaBase.userLocked = rec.userLocked;
      }
      if (Array.isArray(rec.operationHistory)) {
        metaBase.operationHistory = deepCloneJson(rec.operationHistory);
      }
      if (Array.isArray(rec.constraints)) {
        metaBase.constraints = deepCloneJson(rec.constraints);
      }
      let mesh = null;
      if (
        kind === "customMultiFaceSolid" &&
        spec.booleanResult &&
        spec.booleanTriangleMesh
      ) {
        const fullSpec = deepCloneJson(spec);
        mesh = rebuildBooleanMeshFromSpec(scene, rec.name, fullSpec, metaBase);
        if (mesh) {
          this.applyShapeFillFromSpec(mesh, fullSpec, { doubleSided: true });
        }
      } else if (kind === "customMultiFaceSolid" && Array.isArray(spec.points) && spec.points.length >= 3) {
        const verts = spec.points.map((p) => new Vector3(p.x, p.y, p.z));
        const tol = Number(spec.coplanarTolerance) || CUSTOM_SOLID_COPLANAR_TOLERANCE;
        mesh = customSolidBuildMultiFaceMesh(scene, rec.name, verts, tol);
        if (mesh) {
          const fullSpec = deepCloneJson(spec);
          mesh.metadata = { ...metaBase, shapeSpec: fullSpec };
          this.applyShapeFillFromSpec(mesh, fullSpec, { doubleSided: true });
        }
      } else if (kind === "customPolyline" && Array.isArray(spec.points) && spec.points.length >= 2) {
        const verts = spec.points.map((p) => new Vector3(p.x, p.y, p.z));
        const lines = [];
        for (let i = 0; i < verts.length; i++) {
          lines.push([verts[i].clone(), verts[(i + 1) % verts.length].clone()]);
        }
        mesh = CreateLineSystem(
          rec.name,
          { lines, useVertexAlpha: true },
          scene
        );
        mesh.color = new Color3(0.32, 0.38, 0.48);
        mesh.alpha = 0.95;
        mesh.metadata = { ...metaBase, shapeSpec: deepCloneJson(spec) };
      } else if (kind === "cube" || kind === "box") {
        const specClone = deepCloneJson(spec);
        const editedVerts = getShapeLocalVertices(specClone);
        if (Array.isArray(spec.points) && editedVerts.length >= 4) {
          const tol = CUSTOM_SOLID_COPLANAR_TOLERANCE;
          mesh = customSolidBuildMultiFaceMesh(scene, rec.name, editedVerts, tol);
          if (!mesh) {
            const w = Math.max(0.01, Number(spec.boxW) || 1);
            const h = Math.max(0.01, Number(spec.boxH) || 1);
            const d = Math.max(0.01, Number(spec.boxD) || 1);
            mesh = MeshBuilder.CreateBox(rec.name, { width: w, height: h, depth: d }, scene);
          }
          mesh.metadata = { ...metaBase, shapeSpec: specClone };
          this.applyShapeFillFromSpec(mesh, specClone);
        } else {
          const w = Math.max(0.01, Number(spec.boxW) || 1);
          const h = Math.max(0.01, Number(spec.boxH) || 1);
          const d = Math.max(0.01, Number(spec.boxD) || 1);
          mesh = MeshBuilder.CreateBox(rec.name, { width: w, height: h, depth: d }, scene);
          const shapeSpec = writeFillSettingsToSpec(
            { ...deepCloneJson(spec), kind: "cube", color, boxW: w, boxH: h, boxD: d },
            readFillSettingsFromSpec(spec)
          );
          mesh.metadata = { ...metaBase, shapeSpec };
          this.applyShapeFillFromSpec(mesh, shapeSpec);
        }
      } else if (kind === "sphere") {
        const r = Math.max(0.01, Number(spec.sphereRadius) || 0.5);
        mesh = MeshBuilder.CreateSphere(
          rec.name,
          { diameter: r * 2, segments: 32 },
          scene
        );
        const shapeSpec = writeFillSettingsToSpec(
          { ...deepCloneJson(spec), kind: "sphere", color, sphereRadius: r },
          readFillSettingsFromSpec(spec)
        );
        mesh.metadata = { ...metaBase, shapeSpec };
        this.applyShapeFillFromSpec(mesh, shapeSpec);
      } else if (kind === "ellipsoid") {
        const rx = Math.max(0.01, Number(spec.ellipsoidRx) || 0.5);
        const ry = Math.max(0.01, Number(spec.ellipsoidRy) || 0.5);
        const rz = Math.max(0.01, Number(spec.ellipsoidRz) || 0.8);
        mesh = MeshBuilder.CreateSphere(
          rec.name,
          { diameterX: rx * 2, diameterY: ry * 2, diameterZ: rz * 2, segments: 32 },
          scene
        );
        const shapeSpec = writeFillSettingsToSpec(
          {
            ...deepCloneJson(spec),
            kind: "ellipsoid",
            color,
            ellipsoidRx: rx,
            ellipsoidRy: ry,
            ellipsoidRz: rz
          },
          readFillSettingsFromSpec(spec)
        );
        mesh.metadata = { ...metaBase, shapeSpec };
        this.applyShapeFillFromSpec(mesh, shapeSpec);
      } else if (isPrimitiveShapeKind(kind)) {
        const params = pickPrimitiveParams(spec);
        mesh = buildPrimitiveShapeMesh(scene, rec.name, kind, params);
        if (!mesh) {
          return null;
        }
        const shapeSpec = writeFillSettingsToSpec(
          {
            ...deepCloneJson(spec),
            ...buildPrimitiveShapeSpecFields(kind, params),
            color
          },
          readFillSettingsFromSpec(spec)
        );
        mesh.metadata = { ...metaBase, shapeSpec };
        this.applyShapeFillFromSpec(mesh, shapeSpec);
      } else if (kind === "polyhedron" || kind === "poly") {
        const size = Math.max(0.01, Number(spec.polySize) || 1);
        const type = Number.isFinite(spec.polyType) ? spec.polyType : 0;
        const specClone = deepCloneJson(spec);
        const editedVerts = getShapeLocalVertices(specClone);
        if (Array.isArray(spec.points) && editedVerts.length >= 4) {
          writeShapeLocalVerticesToSpec(specClone, editedVerts);
          const custom = {
            vertex: editedVerts.map((v) => [v.x, v.y, v.z]),
            face: specClone.faces.map((f) => [...f])
          };
          mesh = MeshBuilder.CreatePolyhedron(
            rec.name,
            { custom, size: 1, flat: false },
            scene
          );
          mesh.metadata = { ...metaBase, shapeSpec: specClone };
          this.applyShapeFillFromSpec(mesh, specClone);
        } else {
          mesh = MeshBuilder.CreatePolyhedron(rec.name, { type, size }, scene);
          const shapeSpec = writeFillSettingsToSpec(
            { ...deepCloneJson(spec), kind: "polyhedron", color, polyType: type, polySize: size },
            readFillSettingsFromSpec(spec)
          );
          mesh.metadata = { ...metaBase, shapeSpec };
          this.applyShapeFillFromSpec(mesh, shapeSpec);
        }
      }
      if (!mesh) {
        return null;
      }
      mesh.position.set(rec.position.x, rec.position.y, rec.position.z);
      if (rec.rotationQuaternion) {
        const q = rec.rotationQuaternion;
        mesh.rotationQuaternion = new Quaternion(q.x, q.y, q.z, q.w);
      } else if (rec.rotation) {
        mesh.rotationQuaternion = null;
        mesh.rotation.set(rec.rotation.x, rec.rotation.y, rec.rotation.z);
      }
      mesh.scaling.set(rec.scaling.x, rec.scaling.y, rec.scaling.z);
      if (rec.userHidden === true) {
        if (this.shouldShowHiddenAsGhost()) {
          mesh.isVisible = true;
          mesh.visibility = VISIBILITY_TOOL_GHOST_ALPHA;
        } else {
          mesh.isVisible = false;
          mesh.visibility = 1;
        }
      } else {
        mesh.isVisible = true;
        mesh.visibility = 1;
      }
      mesh.isPickable = true;
      return mesh;
    },
    /** 捕获自定义形状会话（含内部撤销/重做栈），嵌入全局快照 */
    captureCustomDrawSessionForGlobal() {
      if (this.activeToolId !== "custom-draw") {
        return null;
      }
      return cloneCustomDrawSessionSnapshot({
        subStep: this.customDrawSubStep,
        pendingX: this.customDrawPendingX,
        pendingY: this.customDrawPendingY,
        vertices: this.customDrawVertices.map((v) => ({
          x: v.x,
          y: v.y,
          z: v.z
        })),
        undoStack: this.customDrawUndoStack,
        redoStack: this.customDrawRedoStack
      });
    },
    /** 从全局快照恢复自定义形状会话（含内部栈） */
    restoreCustomDrawSessionFromGlobal(cd) {
      if (!cd) {
        this.resetCustomDrawSession();
        return;
      }
      this.customDrawVertices = (cd.vertices || []).map(
        (p) => new Vector3(p.x, p.y, p.z)
      );
      this.customDrawSubStep = cd.subStep === "height" ? "height" : "plane";
      this.customDrawPendingX = Number(cd.pendingX) || 0;
      this.customDrawPendingY = Number(cd.pendingY) || 0;
      this.customDrawUndoStack = (cd.undoStack || []).map((s) => deepCloneJson(s));
      this.customDrawRedoStack = (cd.redoStack || []).map((s) => deepCloneJson(s));
      this.customDrawLeftButtonDown = false;
      this.customDrawLeftDragBeyondThreshold = false;
    },
    captureGlobalSnapshot() {
      const ld = this.lightDirection || new Vector3(0, 1, 0);
      return {
        meshIndex: this.meshIndex,
        selectedMeshNames: [...this.selectedMeshNames],
        lightDirection: { x: ld.x, y: ld.y, z: ld.z },
        shapes: this.getShapeMeshes().map((m) => this.serializeShapeMesh(m)),
        customDraw: this.captureCustomDrawSessionForGlobal(),
        sceneHierarchy: deepCloneJson(this.sceneHierarchy)
      };
    },
    applyGlobalSnapshot(snap) {
      if (!this.scene || !snap) {
        return;
      }
      this.globalHistoryLock = true;
      this.disposeCustomDrawVisuals();
      this.getShapeMeshes().forEach((m) => m.dispose());
      (snap.shapes || []).forEach((rec) => {
        this.rebuildShapeFromRecord(rec);
      });
      this.meshIndex = Number.isFinite(snap.meshIndex) ? snap.meshIndex : 0;
      this.selectedMeshNames = [...(snap.selectedMeshNames || [])];
      const ld = snap.lightDirection;
      if (ld && this.mainLight) {
        this.lightDirection = new Vector3(ld.x, ld.y, ld.z).normalize();
        this.mainLight.direction.copyFrom(this.lightDirection);
        this.refreshLightDirectionVisual();
        this.updateLightGizmo();
      }
      this.restoreCustomDrawSessionFromGlobal(snap.customDraw);
      if (this.activeToolId === "custom-draw") {
        this.customDrawSyncVisualsAfterHistory();
      }
      this.hoveredMeshName = null;
      this.deletePressCandidateName = null;
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
      this.updateLightGizmo();
      if (this.shouldShowHiddenAsGhost()) {
        this.applyVisibilityToolGhostPreview();
      }
      if (snap.sceneHierarchy) {
        this.sceneHierarchy = deepCloneJson(snap.sceneHierarchy);
      }
      // 与场景网格对齐：补全新建形状、移除已删除项，并修复仅更新了 mesh 未更新大纲的情况
      this.syncSceneHierarchyFromMeshes();
      this.globalHistoryLock = false;
    },
    pushGlobalUndoBeforeMutation(operationMeta = null) {
      if (this.globalHistoryLock || !this.scene) {
        return;
      }
      this.globalRedoStack = [];
      if (!Array.isArray(this.sceneOperationHistory)) {
        this.sceneOperationHistory = [];
      }
      // 撤销后产生新操作时，丢弃后续已失效分支
      if (this.operationHistoryCursor < this.sceneOperationHistory.length - 1) {
        this.sceneOperationHistory = this.sceneOperationHistory.slice(
          0,
          this.operationHistoryCursor + 1
        );
      }
      this.globalUndoStack.push({ snapshot: this.captureGlobalSnapshot() });
      while (this.globalUndoStack.length > MAX_GLOBAL_UNDO) {
        this.globalUndoStack.shift();
        if (this.sceneOperationHistory.length) {
          this.sceneOperationHistory.shift();
          this.operationHistoryCursor = Math.max(-1, this.operationHistoryCursor - 1);
        }
      }
      if (operationMeta) {
        this.sceneOperationHistory.push({
          ...operationMeta,
          label: operationMeta.label || operationMeta.type
        });
        while (this.sceneOperationHistory.length > MAX_GLOBAL_UNDO) {
          this.sceneOperationHistory.shift();
          this.operationHistoryCursor = Math.max(-1, this.operationHistoryCursor - 1);
        }
        this.operationHistoryCursor = this.sceneOperationHistory.length - 1;
      }
    },
    globalUndo() {
      if (!this.scene || this.globalUndoStack.length <= 1) {
        return;
      }
      this.globalHistoryLock = true;
      this.globalRedoStack.push({
        snapshot: this.captureGlobalSnapshot()
      });
      // 栈顶快照即「当前操作前」的状态，pop 后直接应用（勿再取 pop 后的新栈顶，否则会多退一步）
      const entry = this.globalUndoStack.pop();
      this.applyGlobalSnapshot(entry.snapshot || entry);
      if (this.operationHistoryCursor >= 0) {
        this.operationHistoryCursor -= 1;
      }
      this.globalHistoryLock = false;
    },
    globalRedo() {
      if (!this.scene || !this.globalRedoStack.length) {
        return;
      }
      if (this.operationHistoryCursor >= this.sceneOperationHistory.length - 1) {
        return;
      }
      this.globalHistoryLock = true;
      const redoEntry = this.globalRedoStack.pop();
      this.globalUndoStack.push({ snapshot: this.captureGlobalSnapshot() });
      this.applyGlobalSnapshot(redoEntry.snapshot || redoEntry);
      this.operationHistoryCursor += 1;
      this.globalHistoryLock = false;
    },
    isPlaygroundTypingTarget(target) {
      return (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      );
    },
    onPlaygroundKeyup(evt) {
      const code = evt.code || "";
      if (code && this.pressedKeyboardCodes) {
        this.pressedKeyboardCodes.delete(code);
      }
      const panKey = this.mapPanCodeToKey(code);
      if (panKey) {
        this.cameraPanKeys[panKey] = false;
      }
      if (this.pressedKeyboardCodes && this.pressedKeyboardCodes.size === 0) {
        this.cameraKeyboardLocked = false;
      }
    },
    onPlaygroundWindowBlur() {
      this.clearCameraPanKeys();
      if (this.pressedKeyboardCodes) {
        this.pressedKeyboardCodes.clear();
      }
      this.cameraKeyboardLocked = false;
    },
    /** 处理编辑器快捷键；返回 true 表示已消费该按键 */
    tryHandlePlaygroundShortcut(evt) {
      if (this.isPlaygroundTypingTarget(evt.target)) {
        return false;
      }
      if (this.activeToolId === "custom-draw") {
        if (evt.key === "Enter") {
          evt.preventDefault();
          this.finalizeCustomDrawPolygon();
          return true;
        }
        const mod = evt.ctrlKey || evt.metaKey;
        if (mod && !evt.altKey) {
          const k = typeof evt.key === "string" ? evt.key.toLowerCase() : "";
          if (k === "z" && !evt.shiftKey) {
            evt.preventDefault();
            this.customDrawUndo();
            return true;
          }
          if (k === "y" || (k === "z" && evt.shiftKey)) {
            evt.preventDefault();
            this.customDrawRedo();
            return true;
          }
        }
        return false;
      }
      if (evt.key === "Delete" && this.hasSelection) {
        evt.preventDefault();
        this.deleteSelected();
        return true;
      }
      const mod = evt.ctrlKey || evt.metaKey;
      const k = typeof evt.key === "string" ? evt.key.toLowerCase() : "";
      // Ctrl+Alt+S 另存为（避免与 Edge Ctrl+Shift+S 冲突）
      if (mod && evt.altKey && k === "s") {
        evt.preventDefault();
        this.saveProjectAs();
        return true;
      }
      if (!mod || evt.altKey) {
        return false;
      }
      if (k === "a") {
        evt.preventDefault();
        this.selectAllShapes();
        return true;
      }
      if (k === "c") {
        evt.preventDefault();
        this.copySelectionToInternalClipboard();
        return true;
      }
      if (k === "x") {
        evt.preventDefault();
        this.cutSelectionToInternalClipboard();
        return true;
      }
      if (k === "v") {
        evt.preventDefault();
        this.pasteFromInternalClipboard();
        return true;
      }
      if (k === "s") {
        evt.preventDefault();
        this.saveProject();
        return true;
      }
      if (k === "z" && !evt.shiftKey) {
        evt.preventDefault();
        this.globalUndo();
        return true;
      }
      if (k === "y" || (k === "z" && evt.shiftKey)) {
        evt.preventDefault();
        this.globalRedo();
        return true;
      }
      return false;
    },
    onPlaygroundKeydown(evt) {
      if (this.isPlaygroundTypingTarget(evt.target)) {
        return;
      }
      const code = evt.code || "";
      if (code && this.pressedKeyboardCodes) {
        this.pressedKeyboardCodes.add(code);
      }
      if (this.cameraKeyboardLocked) {
        evt.preventDefault();
        return;
      }
      // 快捷键优先于 WASD，避免 Ctrl+A/S 等与平移键位冲突
      if (this.tryHandlePlaygroundShortcut(evt)) {
        if (this.isPlaygroundShortcutModifierHeld(evt)) {
          this.clearCameraPanKeys();
        }
        return;
      }
      // 修饰键按下时暂停 WASD 平移
      if (this.isPlaygroundModifierKeyCode(code) || this.isPlaygroundShortcutModifierHeld(evt)) {
        this.clearCameraPanKeys();
      }
      const panKey = this.mapPanCodeToKey(code);
      if (panKey && this.canUseCameraKeyboardPan() && !this.isPlaygroundShortcutModifierHeld(evt)) {
        this.cameraPanKeys[panKey] = true;
        evt.preventDefault();
        return;
      }
      // 无修饰键且已按住 WASD 时，与其他普通键冲突则锁定
      if (
        this.isCameraPanKeyHeld() &&
        code &&
        !this.isCameraPanKeyCode(code) &&
        !this.shouldSuppressCameraPanConflict(evt, code)
      ) {
        this.activateCameraKeyboardLock();
        evt.preventDefault();
      }
    },
    /** Ctrl+A：选中当前场景内全部形状 */
    selectAllShapes() {
      if (!this.scene || this.activeToolId === "custom-draw") {
        return;
      }
      const all = this.getShapeMeshes();
      if (!all.length) {
        return;
      }
      this.setSelectedMeshes(all, { additive: false });
    },
    /** Ctrl+C：将当前选中形状序列化到内部剪贴板 */
    copySelectionToInternalClipboard() {
      if (!this.scene) {
        return;
      }
      const meshes = this.getSelectedMeshes().filter((m) => this.isShapeMesh(m));
      if (!meshes.length) {
        return;
      }
      this.internalClipboardRecords = meshes.map((m) => deepCloneJson(this.serializeShapeMesh(m)));
    },
    /** Ctrl+X：复制到内部剪贴板后删除原物体（一步撤销可恢复） */
    cutSelectionToInternalClipboard() {
      if (!this.scene) {
        return;
      }
      const meshes = this.getSelectedMeshes().filter((m) => this.isShapeMesh(m));
      if (!meshes.length) {
        return;
      }
      this.internalClipboardRecords = meshes.map((m) => deepCloneJson(this.serializeShapeMesh(m)));
      this.deleteSelected(
        createOperationMeta("cut", OPERATION_TYPE_LABELS.cut, {
          shapeNames: meshes.map((m) => m.name),
          scope: "shape"
        })
      );
    },
    /** 为粘贴生成唯一网格名并递增 meshIndex */
    allocatePastedShapeName(shapeSpec) {
      const spec = shapeSpec || {};
      const kind = spec.kind;
      const idx = this.meshIndex;
      let name;
      if (kind === "cube" || kind === "box") {
        name = `shape-box-${idx}`;
      } else if (kind === "sphere") {
        name = `shape-sphere-${idx}`;
      } else if (kind === "ellipsoid") {
        name = `shape-ellipsoid-${idx}`;
      } else if (isPrimitiveShapeKind(kind)) {
        name = allocatePrimitiveShapeName(kind, idx);
      } else if (kind === "polyhedron" || kind === "poly") {
        name = `shape-poly-${idx}`;
      } else if (kind === "customMultiFaceSolid" || kind === "customPolyline") {
        name = `shape-custom-${idx}`;
      } else {
        name = `shape-paste-${idx}`;
      }
      this.meshIndex += 1;
      return name;
    },
    /** Ctrl+V：从内部剪贴板克隆形状（位置与剪贴时一致） */
    pasteFromInternalClipboard() {
      if (!this.scene || !this.internalClipboardRecords.length) {
        return;
      }
      this.pushGlobalUndoBeforeMutation(
        createOperationMeta("paste", OPERATION_TYPE_LABELS.paste, { scope: "scene" })
      );
      const pastedMeshes = [];
      for (const src of this.internalClipboardRecords) {
        const rec = deepCloneJson(src);
        const name = this.allocatePastedShapeName(rec.shapeSpec);
        rec.name = name;
        rec.position = deepCloneJson(src.position || { x: 0, y: 0, z: 0 });
        const mesh = this.rebuildShapeFromRecord(rec);
        if (mesh) {
          pastedMeshes.push(mesh);
        }
      }
      if (pastedMeshes.length) {
        this.setSelectedMeshes(pastedMeshes, { additive: false });
      }
      this.syncSceneHierarchyFromMeshes();
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
    },
    createSceneGridMesh() {
      const gridLines = [];
      const half = 12;
      const step = 2;
      const y = 0.02;
      for (let x = -half; x <= half; x += step) {
        gridLines.push([new Vector3(x, y, -half), new Vector3(x, y, half)]);
      }
      for (let z = -half; z <= half; z += step) {
        gridLines.push([new Vector3(-half, y, z), new Vector3(half, y, z)]);
      }
      const mesh = CreateLineSystem(
        "scene-grid",
        { lines: gridLines, useVertexAlpha: false },
        this.scene
      );
      mesh.color = new Color3(0.55, 0.65, 0.82);
      mesh.isPickable = false;
      mesh.isVisible = this.canvasShowGrid;
      mesh.metadata = { ...(mesh.metadata || {}), isSceneGrid: true };
      return mesh;
    },
    /** 打开清屏确认弹窗 */
    openClearSceneDialog() {
      this.clearSceneDialogOpen = true;
    },
    closeClearSceneDialog() {
      this.clearSceneDialogOpen = false;
    },
    /** 确认清屏：移除全部形状并恢复默认场景状态 */
    confirmClearScene() {
      if (!this.scene) {
        return;
      }
      this.pushGlobalUndoBeforeMutation(
        createOperationMeta("clearScene", OPERATION_TYPE_LABELS.clearScene, { scope: "scene" })
      );
      this.clearSceneDialogOpen = false;
    },
    /** 打开退出登录确认弹窗 */
    openLogoutDialog() {
      this.logoutDialogOpen = true;
    },
    closeLogoutDialog() {
      this.logoutDialogOpen = false;
    },
    confirmLogout() {
      this.logoutDialogOpen = false;
      this.requestLeaveWithSaveGuard("logout");
    },
    /** 场景内是否有用户形状 */
    hasSceneShapes() {
      return this.getShapeMeshes().length > 0;
    },
    /** 操作历史是否有未保存的编辑记录 */
    hasUnsavedSceneOperations() {
      return (
        Array.isArray(this.sceneOperationHistory) && this.sceneOperationHistory.length > 0
      );
    },
    navigateToPortal() {
      this.$router.push({ name: "portal" });
    },
    /** 执行离开动作（返回首页 / 退出登录） */
    completeLeaveAction(action) {
      if (action === "logout") {
        this.exitApp();
        return;
      }
      this.navigateToPortal();
    },
    /** 保存成功后继续未完成的离开流程 */
    completePendingLeaveAfterSave(saved) {
      if (!this.pendingLeaveAction || !saved) {
        return;
      }
      const action = this.pendingLeaveAction;
      this.pendingLeaveAction = null;
      this.completeLeaveAction(action);
    },
    /**
     * 离开 Playground 前的统一检查：
     * 无形状或无操作历史则直接离开；否则弹出未保存确认框
     */
    requestLeaveWithSaveGuard(action) {
      if (!this.hasSceneShapes() || !this.hasUnsavedSceneOperations()) {
        this.completeLeaveAction(action);
        return;
      }
      this.pendingLeaveAction = action;
      this.unsavedLeaveDialogOpen = true;
    },
    /** 用户菜单：返回首页 */
    onGoHomeRequest() {
      this.requestLeaveWithSaveGuard("home");
    },
    cancelUnsavedLeaveDialog() {
      this.unsavedLeaveDialogOpen = false;
      this.pendingLeaveAction = null;
    },
    /** 未保存确认：先保存再离开 */
    confirmUnsavedLeaveSave() {
      this.unsavedLeaveDialogOpen = false;
      this.saveProject();
    },
    /** 未保存确认：清屏后直接离开 */
    confirmUnsavedLeaveDiscard() {
      this.unsavedLeaveDialogOpen = false;
      const action = this.pendingLeaveAction;
      this.pendingLeaveAction = null;
      this.resetSceneToDefault();
      this.seedInitialGlobalHistory();
      this.completeLeaveAction(action);
    },
    /** 将画布恢复为初始默认状态（无形状） */
    resetSceneToDefault() {
      this.disposeAddShapeGhost();
      this.clearAddShapePlacementInProgress();
      this.shapePlacementMode = false;
      this.applyGlobalSnapshot({
        meshIndex: 0,
        selectedMeshNames: [],
        lightDirection: { x: 0, y: 1, z: 0 },
        shapes: [],
        customDraw: null
      });

      if (this.camera) {
        this.camera.alpha = Math.PI / 4;
        this.camera.beta = Math.PI / 3;
        this.camera.radius = 14;
        this.camera.target.set(0, 1, 0);
        this.clampCameraToLimits();
      }

      this.canvasShowGround = true;
      this.canvasShowAxes = false;
      this.canvasShowGrid = false;
      const ground = this.scene.getMeshByName("ground");
      if (ground) {
        ground.setEnabled(true);
      }
      if (this.worldAxesMesh) {
        this.worldAxesMesh.dispose();
        this.worldAxesMesh = null;
      }
      if (this.sceneGridMesh) {
        this.sceneGridMesh.isVisible = false;
      }

      this.resetShapeFormDefaults();
      this.syncDyeFillFromSelection();
      invalidateExportRenderCache(this.scene, "clear-scene");
      this.projectIsNew = true;
      this.projectFileName = "";
      this.projectFileHandle = null;
      this.projectStorageKind = null;
      this.projectCloudId = "";
    },
    /** 获取当前登录令牌（云端功能需要） */
    requireAuthToken() {
      const user = this.currentUser || loadCurrentUser();
      if (!user?.token) {
        window.alert("请先登录后再使用云端功能。");
        return null;
      }
      return user.token;
    },
    /** 打开保存/另存为位置选择弹窗 */
    openSaveDestinationDialog(mode) {
      this.saveDestinationMode = mode === "saveAs" ? "saveAs" : "save";
      this.saveDestinationPick = "local";
      this.saveCloudProjectName = (this.projectFileName || "").replace(/\.zip$/i, "");

      if (this.saveDestinationMode === "save") {
        if (this.projectStorageKind === "cloud" && this.projectCloudId) {
          this.saveDestinationPick = "cloud";
        } else if (this.projectStorageKind === "local") {
          this.saveDestinationPick = "local";
        }
      }

      this.saveDestinationDialogOpen = true;
    },
    closeSaveDestinationDialog() {
      if (this.projectFileBusy) {
        return;
      }
      this.saveDestinationDialogOpen = false;
      this.pendingLeaveAction = null;
    },
    /** 确认保存位置并执行 */
    async confirmSaveDestinationDialog() {
      if (this.projectFileBusy || !this.scene) {
        return;
      }
      let saved = false;
      if (this.saveDestinationPick === "cloud") {
        if (
          this.saveDestinationMode === "save" &&
          this.projectStorageKind === "cloud" &&
          this.projectCloudId
        ) {
          saved = await this.saveCloudProjectOverwrite();
        } else {
          const name = (this.saveCloudProjectName || "").trim();
          if (!name) {
            window.alert("请输入项目名称。");
            return;
          }
          saved = await this.saveCloudProjectCreate(name);
        }
        this.saveDestinationDialogOpen = false;
        this.completePendingLeaveAfterSave(saved);
        return;
      }

      if (this.saveDestinationMode === "saveAs") {
        saved = await this.executeLocalSaveAs();
      } else {
        saved = await this.executeLocalSave();
      }
      this.saveDestinationDialogOpen = false;
      this.completePendingLeaveAfterSave(saved);
    },
    /** 新建云端项目 */
    async saveCloudProjectCreate(projectsName) {
      const token = this.requireAuthToken();
      if (!token) {
        return false;
      }
      this.projectFileBusy = true;
      try {
        const blob = await this.buildProjectZipBlob();
        const project = await createCloudProject(token, projectsName, blob);
        this.projectStorageKind = "cloud";
        this.projectCloudId = project.projectsId;
        this.projectFileName = project.projectsName;
        this.projectFileHandle = null;
        this.projectIsNew = false;
        return true;
      } catch (err) {
        console.error(err);
        window.alert(err?.message || "云端保存失败，请重试。");
        return false;
      } finally {
        this.projectFileBusy = false;
      }
    },
    /** 覆盖当前云端项目 */
    async saveCloudProjectOverwrite() {
      const token = this.requireAuthToken();
      if (!token || !this.projectCloudId) {
        return false;
      }
      this.projectFileBusy = true;
      try {
        const blob = await this.buildProjectZipBlob();
        await updateCloudProjectFile(token, this.projectCloudId, blob);
        this.projectStorageKind = "cloud";
        this.projectIsNew = false;
        return true;
      } catch (err) {
        console.error(err);
        window.alert(err?.message || "云端保存失败，请重试。");
        return false;
      } finally {
        this.projectFileBusy = false;
      }
    },
    onSettingsExportAction(kind) {
      if (kind === "save") {
        this.saveProject();
      } else if (kind === "saveAs") {
        this.saveProjectAs();
      } else if (kind === "exportAs") {
        this.openExportImageDialog();
      }
    },
    /** 捕获用于 .hsl 保存的完整项目状态 */
    captureProjectSaveState() {
      const snap = this.captureGlobalSnapshot();
      const cam = this.camera;
      let cameraState = null;
      if (cam) {
        cameraState = {
          alpha: cam.alpha,
          beta: cam.beta,
          radius: cam.radius,
          target: { x: cam.target.x, y: cam.target.y, z: cam.target.z }
        };
      }
      return {
        ...snap,
        camera: cameraState,
        canvasSettings: {
          showGround: this.canvasShowGround,
          showAxes: this.canvasShowAxes,
          showGrid: this.canvasShowGrid
        }
      };
    },
    /** 从 .hsl 文档恢复场景 */
    applyProjectDocument(doc) {
      if (!doc) {
        return;
      }
      const snap = {
        meshIndex: doc.meshIndex,
        selectedMeshNames: doc.selectedMeshNames || [],
        lightDirection: doc.lightDirection || { x: 0, y: 1, z: 0 },
        shapes: doc.shapes || [],
        customDraw: doc.customDraw ?? null
      };
      this.applyGlobalSnapshot(snap);
      if (doc.sceneHierarchy) {
        this.sceneHierarchy = deepCloneJson(doc.sceneHierarchy);
      }
      this.syncSceneHierarchyFromMeshes();

      const cs = doc.canvasSettings;
      if (cs) {
        this.canvasShowGround = cs.showGround !== false;
        this.canvasShowAxes = !!cs.showAxes;
        this.canvasShowGrid = !!cs.showGrid;
        const ground = this.scene?.getMeshByName("ground");
        if (ground) {
          ground.setEnabled(this.canvasShowGround);
        }
        if (this.canvasShowAxes) {
          if (!this.worldAxesMesh) {
            this.worldAxesMesh = this.createWorldAxesMesh();
          }
        } else if (this.worldAxesMesh) {
          this.worldAxesMesh.dispose();
          this.worldAxesMesh = null;
        }
        if (this.sceneGridMesh) {
          this.sceneGridMesh.isVisible = this.canvasShowGrid;
        }
      }

      const camData = doc.camera;
      if (camData && this.camera) {
        if (Number.isFinite(camData.alpha)) {
          this.camera.alpha = camData.alpha;
        }
        if (Number.isFinite(camData.beta)) {
          this.camera.beta = camData.beta;
        }
        if (Number.isFinite(camData.radius)) {
          this.camera.radius = camData.radius;
        }
        if (camData.target) {
          this.camera.target.set(
            camData.target.x ?? 0,
            camData.target.y ?? 1,
            camData.target.z ?? 0
          );
        }
        this.clampCameraToLimits();
      }

      this.seedInitialGlobalHistory();
    },
    /** 构建项目 zip Blob */
    async buildProjectZipBlob() {
      const state = this.captureProjectSaveState();
      const { document, assets } = buildHslDocument(state);
      return createProjectZip(document, assets);
    },
    /** 将 zip 写入已关联的文件（File System Access API） */
    async writeBlobToProjectHandle(handle, blob) {
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
    },
    /** 通过保存对话框获取 zip 目标（优先 File System Access API） */
    async pickProjectSaveDestination(suggestedName) {
      if (typeof window.showSaveFilePicker === "function") {
        try {
          const handle = await window.showSaveFilePicker({
            suggestedName,
            types: [
              {
                description: "HuaShuLin 项目",
                accept: { "application/zip": [".zip"] }
              }
            ]
          });
          return { handle, fileName: handle.name || suggestedName };
        } catch (err) {
          if (err?.name === "AbortError") {
            return null;
          }
        }
      }
      return { handle: null, fileName: suggestedName };
    },
    /** 保存：先弹出本地/云端选择 */
    saveProject() {
      if (this.projectFileBusy || !this.scene) {
        return;
      }
      this.openSaveDestinationDialog("save");
    },
    /** 另存为：先弹出本地/云端选择 */
    saveProjectAs() {
      if (this.projectFileBusy || !this.scene) {
        return;
      }
      this.openSaveDestinationDialog("saveAs");
    },
    /** 本地保存：覆盖已有本地项目，否则走另存为 */
    async executeLocalSave() {
      if (
        this.projectStorageKind !== "local" ||
        this.projectIsNew ||
        !this.projectFileHandle
      ) {
        return this.executeLocalSaveAs();
      }
      this.projectFileBusy = true;
      try {
        const blob = await this.buildProjectZipBlob();
        await this.writeBlobToProjectHandle(this.projectFileHandle, blob);
        this.projectStorageKind = "local";
        this.projectCloudId = "";
        this.projectIsNew = false;
        return true;
      } catch (err) {
        console.error(err);
        window.alert("保存失败，请尝试「另存为」。");
        return false;
      } finally {
        this.projectFileBusy = false;
      }
    },
    /** 本地另存为 */
    async executeLocalSaveAs() {
      if (this.projectFileBusy || !this.scene) {
        return false;
      }
      const suggestedName = defaultProjectZipName(
        this.projectFileName.replace(/\.zip$/i, "") || "未命名项目"
      );
      const dest = await this.pickProjectSaveDestination(suggestedName);
      if (!dest) {
        return false;
      }
      this.projectFileBusy = true;
      try {
        const blob = await this.buildProjectZipBlob();
        if (dest.handle) {
          await this.writeBlobToProjectHandle(dest.handle, blob);
          this.projectFileHandle = dest.handle;
          this.projectFileName = dest.fileName;
          this.projectStorageKind = "local";
          this.projectCloudId = "";
          this.projectIsNew = false;
        } else {
          downloadBlob(blob, dest.fileName);
          this.projectFileHandle = null;
          this.projectFileName = dest.fileName;
          this.projectStorageKind = "local";
          this.projectCloudId = "";
          this.projectIsNew = false;
        }
        return true;
      } catch (err) {
        console.error(err);
        window.alert("另存为失败，请重试。");
        return false;
      } finally {
        this.projectFileBusy = false;
      }
    },
    /** 本地打开：选择 zip 文件 */
    openProjectLocal() {
      if (this.projectFileBusy) {
        return;
      }
      const input = this.$refs.openProjectInput;
      if (input) {
        input.value = "";
        input.click();
      }
    },
    /** 云端打开：列出项目并选择 */
    async openProjectCloud() {
      const token = this.requireAuthToken();
      if (!token) {
        return;
      }
      this.cloudOpenLoading = true;
      this.cloudProjects = [];
      this.cloudOpenSelectedId = "";
      try {
        const projects = await listCloudProjects(token);
        if (!projects.length) {
          window.alert("云端内暂无项目。");
          return;
        }
        this.cloudProjects = projects;
        this.cloudOpenDialogOpen = true;
      } catch (err) {
        console.error(err);
        window.alert(err?.message || "读取云端项目失败。");
      } finally {
        this.cloudOpenLoading = false;
      }
    },
    closeCloudOpenDialog() {
      if (this.projectFileBusy) {
        return;
      }
      this.cloudOpenDialogOpen = false;
    },
    /** 打开选中的云端项目 */
    async confirmCloudOpenProject() {
      const token = this.requireAuthToken();
      if (!token || !this.cloudOpenSelectedId || this.projectFileBusy) {
        return;
      }
      const selected = this.cloudProjects.find(
        (item) => item.projectsId === this.cloudOpenSelectedId
      );
      if (!selected) {
        return;
      }
      this.projectFileBusy = true;
      try {
        const buffer = await downloadCloudProjectFile(token, selected.projectsId);
        await this.loadProjectFromArrayBuffer(buffer, {
          fileName: selected.projectsName,
          fileHandle: null,
          storageKind: "cloud",
          cloudProjectId: selected.projectsId
        });
        this.cloudOpenDialogOpen = false;
      } catch (err) {
        console.error(err);
        window.alert(err?.message || "打开云端项目失败。");
      } finally {
        this.projectFileBusy = false;
      }
    },
    /** 处理用户选择的 zip 文件 */
    async onOpenProjectFileSelected(evt) {
      const file = evt.target?.files?.[0];
      if (!file) {
        return;
      }
      this.projectFileBusy = true;
      try {
        const buffer = await file.arrayBuffer();
        await this.loadProjectFromArrayBuffer(buffer, {
          fileName: file.name,
          fileHandle: null,
          storageKind: "local",
          cloudProjectId: ""
        });
      } catch (err) {
        console.error(err);
        window.alert(err?.message || "不支持的格式");
      } finally {
        this.projectFileBusy = false;
        if (evt.target) {
          evt.target.value = "";
        }
      }
    },
    /** 从 ArrayBuffer 加载 zip 项目 */
    async loadProjectFromArrayBuffer(arrayBuffer, meta = {}) {
      const { document } = await parseProjectZip(arrayBuffer);
      this.applyProjectDocument(document);
      invalidateExportRenderCache(this.scene, "load-project");
      this.projectIsNew = false;
      this.projectFileName = meta.fileName || "";
      this.projectFileHandle = meta.fileHandle || null;
      this.projectStorageKind = meta.storageKind || "local";
      this.projectCloudId = meta.cloudProjectId || "";
    },
    openExportImageDialog() {
      this.exportImageFormat = "png";
      this.exportImageQuality = EXPORT_QUALITY_HIGH;
      this.applyLastExportPreset();
      this.exportImageDialogOpen = true;
    },
    showShortcutsHelp() {
      window.alert("快捷键完整列表见项目根目录 shortcuts.md 文档。");
    },
    closeExportImageDialog() {
      if (this.exportImageBusy) {
        return;
      }
      this.exportImageDialogOpen = false;
    },
    /** 确认导出为图片 */
    async confirmExportProjectAsImage() {
      if (this.exportImageBusy || !this.engine || !this.scene || !this.camera) {
        return;
      }
      const baseName = this.projectFileName
        ? this.projectFileName.replace(/\.zip$/i, "")
        : "画布导出";
      const suggestedName = defaultExportImageFileName(baseName, this.exportImageFormat);

      // 先弹保存对话框：8K 渲染耗时长，若后弹窗会超出用户手势有效期导致自动下载
      const dest = await pickImageSaveDestination(suggestedName, this.exportImageFormat);
      if (!dest) {
        return;
      }

      this.exportImageBusy = true;
      try {
        const ld = this.lightDirection || new Vector3(0, 1, 0);
        const blob = await exportSceneToImageBlob(this.engine, this.scene, this.camera, {
          lightDirection: { x: ld.x, y: ld.y, z: ld.z },
          format: this.exportImageFormat,
          renderQuality: this.exportImageQuality,
          hideGrid: true,
          hideAxes: true,
          showGround: this.canvasShowGround
        });
        if (!blob || blob.size === 0) {
          throw new Error("导出的图片为空");
        }

        if (dest.handle) {
          await writeImageBlobToFileHandle(dest.handle, blob);
        } else {
          downloadBlob(blob, dest.fileName);
        }
        this.rememberExportPreset();
        this.exportImageDialogOpen = false;
      } catch (err) {
        console.error(err);
        window.alert("导出图片失败，请重试。");
      } finally {
        this.exportImageBusy = false;
      }
    },
    toggleCanvasGroundVisible() {
      this.canvasShowGround = !this.canvasShowGround;
      const ground = this.scene && this.scene.getMeshByName("ground");
      if (ground) {
        ground.setEnabled(this.canvasShowGround);
      }
    },
    createWorldAxesMesh() {
      const scene = this.scene;
      const L = WORLD_AXIS_HALF_EXTENT;
      /** 顶点色用 Color4；LinesMesh 为栅格线（通常 1px），避免 GreasedLine 带宽在分辨率/投影下被放大成巨粗 */
      const cX = new Color4(0.88, 0.25, 0.22, 1);
      const cY = new Color4(0.22, 0.82, 0.38, 1);
      const cZ = new Color4(0.28, 0.52, 0.98, 1);
      const mesh = CreateLineSystem(
        "world-axes-xyz",
        {
          lines: [
            [new Vector3(-L, 0, 0), new Vector3(L, 0, 0)],
            [new Vector3(0, -L, 0), new Vector3(0, L, 0)],
            [new Vector3(0, 0, -L), new Vector3(0, 0, L)]
          ],
          colors: [
            [cX, cX],
            [cY, cY],
            [cZ, cZ]
          ],
          useVertexAlpha: false
        },
        scene
      );
      mesh.isPickable = false;
      mesh.renderingGroupId = 2;
      return mesh;
    },
    toggleCanvasAxesVisible() {
      this.canvasShowAxes = !this.canvasShowAxes;
      if (!this.scene) {
        return;
      }
      if (this.canvasShowAxes) {
        if (!this.worldAxesMesh) {
          this.worldAxesMesh = this.createWorldAxesMesh();
        }
      } else if (this.worldAxesMesh) {
        this.worldAxesMesh.dispose();
        this.worldAxesMesh = null;
      }
    },
    toggleCanvasGridVisible() {
      this.canvasShowGrid = !this.canvasShowGrid;
      if (this.sceneGridMesh && !this.sceneGridMesh.isDisposed()) {
        this.sceneGridMesh.isVisible = this.canvasShowGrid;
      }
    },
    handleCanvasWheel(ev) {
      if (
        this.activeToolId === "custom-draw" &&
        this.camera &&
        ev &&
        typeof ev.deltaY === "number"
      ) {
        const factor = ev.deltaY > 0 ? 1.06 : 1 / 1.06;
        const r = this.camera.radius * factor;
        this.camera.radius = Math.max(CAMERA_MIN_RADIUS, r);
      }
      if (this.zoomUpdateTimer) {
        window.clearTimeout(this.zoomUpdateTimer);
      }
      this.zoomUpdateTimer = window.setTimeout(() => {
        this.zoomUpdateTimer = null;
        this.updateActiveGizmoTransform();
      }, 120);
    },
    handleTool(tool) {
      const prev = this.activeToolId;
      const next = tool.id;

      // 再次点击同一工具：细节栏已隐藏则重新展开；已展开则保持现状（不重置工具状态）
      if (prev === next) {
        if (this.hasActiveToolDetails && this.toolDetailsCollapsed) {
          this.toolDetailsCollapsed = false;
        }
        return;
      }

      if (prev === "custom-draw" && next !== "custom-draw") {
        this.disposeCustomDrawVisuals();
        this.resetCustomDrawSession();
      }

      if (next === "add-shape" || next === "custom-draw" || next === "lighting") {
        this.clearSelection();
      }

      this.activeToolId = next;
      if (next === "color") {
        this.syncDyeFillFromSelection();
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
        this.teardownTranslateGizmo();
        if (this.shouldShowShapeVertexHandles()) {
          this.refreshShapeVertexHandleSession();
        } else {
          this.teardownShapeVertexHandleSession();
        }
        this.refreshTranslateAxisColors();
      } else {
        this.refreshShapeVertexHandleSession();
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
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
      this.updateLightGizmo();
      this.refreshMeshHighlights();
      if (this.shouldShowHiddenAsGhost()) {
        this.applyVisibilityToolGhostPreview();
      }
      if (next === "custom-draw") {
        this.disposeCustomDrawVisuals();
        this.$nextTick(() => {
          if (this.activeToolId === "custom-draw") {
            this.updateCustomDrawFromPointerMove();
          }
        });
      } else if (prev === "custom-draw") {
        this.ensureCameraControl();
      }
      this.$nextTick(() => {
        this.updateRotateGizmo();
        this.updateScaleGizmo();
        this.updateMirrorGizmo();
        this.ensureCameraControl();
      });
    },
    resetShapeFormDefaults() {
      this.shapeForm = {
        kind: "cube",
        boxW: 1,
        boxH: 1,
        boxD: 1,
        sphereRadius: 0.5,
        ellipsoidRx: 0.5,
        ellipsoidRy: 0.5,
        ellipsoidRz: 0.8,
        polyType: 0,
        polySize: 1,
        ...defaultPrimitiveShapeParams(),
        posX: 0,
        posY: 1,
        posZ: 0,
        color: "#64748b"
      };
    },
    applySolidShapeMaterial(mesh, colorHex, options = {}) {
      shapeMaterialUtil.applySolidShapeMaterial(mesh, this.scene, colorHex, options);
    },
    applyShapeFillFromSpec(mesh, shapeSpec, options = {}) {
      shapeMaterialUtil.applyShapeFillMaterial(mesh, this.scene, shapeSpec, options);
    },
    applyGhostShapeMaterial(mesh, colorHex) {
      shapeMaterialUtil.applyGhostShapeMaterial(mesh, this.scene, colorHex);
    },
    getShapeFormGeomKey() {
      const f = this.shapeForm;
      if (f.kind === "cube") {
        return `c:${f.boxW},${f.boxH},${f.boxD}`;
      }
      if (f.kind === "sphere") {
        return `s:${f.sphereRadius}`;
      }
      if (f.kind === "ellipsoid") {
        return `e:${f.ellipsoidRx},${f.ellipsoidRy},${f.ellipsoidRz}`;
      }
      if (isPrimitiveShapeKind(f.kind)) {
        return getPrimitiveGeomKey(f.kind, f);
      }
      return `p:${f.polyType},${f.polySize}`;
    },
    buildShapeMeshAt(name, position) {
      const f = this.shapeForm;
      const scene = this.scene;
      let mesh;
      if (f.kind === "cube") {
        const w = Math.max(0.01, Number(f.boxW) || 1);
        const h = Math.max(0.01, Number(f.boxH) || 1);
        const d = Math.max(0.01, Number(f.boxD) || 1);
        mesh = MeshBuilder.CreateBox(
          name,
          { width: w, height: h, depth: d },
          scene
        );
      } else if (f.kind === "sphere") {
        const r = Math.max(0.01, Number(f.sphereRadius) || 0.5);
        mesh = MeshBuilder.CreateSphere(
          name,
          { diameter: r * 2, segments: 32 },
          scene
        );
      } else if (f.kind === "ellipsoid") {
        const rx = Math.max(0.01, Number(f.ellipsoidRx) || 0.5);
        const ry = Math.max(0.01, Number(f.ellipsoidRy) || 0.5);
        const rz = Math.max(0.01, Number(f.ellipsoidRz) || 0.8);
        mesh = MeshBuilder.CreateSphere(
          name,
          { diameterX: rx * 2, diameterY: ry * 2, diameterZ: rz * 2, segments: 32 },
          scene
        );
      } else if (isPrimitiveShapeKind(f.kind)) {
        mesh = buildPrimitiveShapeMesh(scene, name, f.kind, f);
      } else {
        const size = Math.max(0.01, Number(f.polySize) || 1);
        const type = Number.isFinite(f.polyType) ? f.polyType : 0;
        mesh = MeshBuilder.CreatePolyhedron(name, { type, size }, scene);
      }
      mesh.position = position.clone();
      return mesh;
    },
    disposeAddShapeGhost() {
      if (this.addShapeGhostMesh && !this.addShapeGhostMesh.isDisposed()) {
        this.addShapeGhostMesh.dispose();
      }
      this.addShapeGhostMesh = null;
      this.addShapeGhostGeomKey = "";
    },
    invalidateAddShapeGhostGeometry() {
      this.addShapeGhostGeomKey = "";
      if (this.addShapeGhostMesh && !this.addShapeGhostMesh.isDisposed()) {
        this.addShapeGhostMesh.dispose();
      }
      this.addShapeGhostMesh = null;
    },
    resetAddShapePlacementSession() {
      this.addShapePlacementSubStep = "plane";
      this.addShapePlacementPendingX = 0;
      this.addShapePlacementPendingY = 0;
      this.addShapePlacementLeftButtonDown = false;
      this.addShapePlacementLeftDragBeyondThreshold = false;
    },
    disposeAddShapePlacementVisuals() {
      const disposeMesh = (m) => {
        if (m && !m.isDisposed()) {
          m.dispose();
        }
      };
      disposeMesh(this.addShapePlacementGridPatchMesh);
      disposeMesh(this.addShapePlacementZRayMesh);
      disposeMesh(this.addShapePlacementPreviewSphere);
      this.addShapePlacementGridPatchMesh = null;
      this.addShapePlacementZRayMesh = null;
      this.addShapePlacementPreviewSphere = null;
    },
    clearAddShapePlacementInProgress() {
      this.disposeAddShapePlacementVisuals();
      this.resetAddShapePlacementSession();
    },
    addShapePlacementEnsurePreviewSphere() {
      if (!this.scene) {
        return;
      }
      if (
        this.addShapePlacementPreviewSphere &&
        !this.addShapePlacementPreviewSphere.isDisposed()
      ) {
        return;
      }
      const mesh = MeshBuilder.CreateSphere(
        "__add_shape_placement_preview_sphere__",
        { diameter: CUSTOM_DRAW_PREVIEW_SPHERE_DIAM, segments: 12 },
        this.scene
      );
      mesh.metadata = { ...(mesh.metadata || {}), isAddShapePlacementOverlay: true };
      mesh.isPickable = false;
      const mat = new StandardMaterial("add-shape-placement-preview-sphere-mat", this.scene);
      mat.diffuseColor = new Color3(0.55, 0.58, 0.62);
      mat.alpha = 0.42;
      mat.disableDepthWrite = true;
      mesh.material = mat;
      this.addShapePlacementPreviewSphere = mesh;
    },
    addShapePlacementRebuildGridPatch(sx, sy) {
      if (!this.scene) {
        return;
      }
      const zp = CUSTOM_DRAW_PLANE_Z_EPS;
      const lines = this.customDrawBuildGridPatchLines(sx, sy, zp);
      if (
        this.addShapePlacementGridPatchMesh &&
        !this.addShapePlacementGridPatchMesh.isDisposed()
      ) {
        this.addShapePlacementGridPatchMesh.dispose();
      }
      const mesh = CreateLineSystem(
        "__add_shape_placement_grid_patch__",
        { lines, useVertexAlpha: false },
        this.scene
      );
      mesh.color = new Color3(0.42, 0.55, 0.78);
      mesh.metadata = { ...(mesh.metadata || {}), isAddShapePlacementOverlay: true };
      mesh.isPickable = false;
      this.addShapePlacementGridPatchMesh = mesh;
    },
    addShapePlacementRebuildZAxisRay(x0, y0) {
      if (!this.scene) {
        return;
      }
      const lines = this.customDrawBuildZAxisRayLines(x0, y0);
      if (this.addShapePlacementZRayMesh && !this.addShapePlacementZRayMesh.isDisposed()) {
        this.addShapePlacementZRayMesh.dispose();
      }
      const mesh = CreateLineSystem(
        "__add_shape_placement_z_ray__",
        { lines, useVertexAlpha: false },
        this.scene
      );
      mesh.color = new Color3(0.35, 0.38, 0.45);
      mesh.metadata = { ...(mesh.metadata || {}), isAddShapePlacementOverlay: true };
      mesh.isPickable = false;
      this.addShapePlacementZRayMesh = mesh;
    },
    updateAddShapeGhostAtPosition(position) {
      if (!this.scene || !position || !this.isAddShapePlacementMode) {
        return;
      }
      const key = this.getShapeFormGeomKey();
      if (
        this.addShapeGhostGeomKey !== key ||
        !this.addShapeGhostMesh ||
        this.addShapeGhostMesh.isDisposed()
      ) {
        this.disposeAddShapeGhost();
        this.addShapeGhostGeomKey = key;
        const g = this.buildShapeMeshAt("__add_shape_ghost__", position);
        g.metadata = { ...(g.metadata || {}), isAddShapeGhost: true };
        g.isPickable = false;
        this.applyGhostShapeMaterial(g, this.shapeForm.color);
        this.addShapeGhostMesh = g;
      }
      this.addShapeGhostMesh.position.copyFrom(position);
      this.addShapeGhostMesh.isVisible = true;
    },
    updateAddShapePlacementFromPointerMove() {
      if (!this.scene || !this.camera || !this.isAddShapePlacementMode) {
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
      this.addShapePlacementEnsurePreviewSphere();
      if (!hit) {
        if (this.addShapePlacementPreviewSphere) {
          this.addShapePlacementPreviewSphere.isVisible = false;
        }
        if (this.addShapePlacementGridPatchMesh) {
          this.addShapePlacementGridPatchMesh.isVisible = false;
        }
        if (this.addShapeGhostMesh && !this.addShapeGhostMesh.isDisposed()) {
          this.addShapeGhostMesh.isVisible = false;
        }
        return;
      }
      const snapped = this.customDrawSnapXYOnZPlane(hit, zWork);
      if (this.addShapePlacementSubStep === "plane") {
        this.addShapePlacementRebuildGridPatch(snapped.x, snapped.y);
        const zVis = Math.max(CUSTOM_DRAW_PREVIEW_SPHERE_DIAM * 0.55, CUSTOM_DRAW_PLANE_Z_EPS);
        this.addShapePlacementPreviewSphere.position.set(snapped.x, snapped.y, zVis);
        this.addShapePlacementPreviewSphere.isVisible = true;
        if (this.addShapeGhostMesh && !this.addShapeGhostMesh.isDisposed()) {
          this.addShapeGhostMesh.isVisible = false;
        }
        return;
      }
      const zRaw = this.customDrawClosestWorldZOnZAxisLine(
        ray,
        this.addShapePlacementPendingX,
        this.addShapePlacementPendingY
      );
      if (zRaw === null || !Number.isFinite(zRaw)) {
        if (this.addShapePlacementPreviewSphere) {
          this.addShapePlacementPreviewSphere.isVisible = false;
        }
        if (this.addShapeGhostMesh && !this.addShapeGhostMesh.isDisposed()) {
          this.addShapeGhostMesh.isVisible = false;
        }
        return;
      }
      const zSnap = this.customDrawSnapZ(zRaw);
      const placementPoint = new Vector3(
        this.addShapePlacementPendingX,
        this.addShapePlacementPendingY,
        zSnap
      );
      this.addShapePlacementPreviewSphere.isVisible = false;
      this.addShapePlacementRebuildGridPatch(
        this.addShapePlacementPendingX,
        this.addShapePlacementPendingY
      );
      this.updateAddShapeGhostAtPosition(placementPoint);
    },
    onAddShapePlacementLeftPointerDown(pointerInfo) {
      const evt = pointerInfo.event;
      if (!evt || evt.button !== 0) {
        return;
      }
      this.addShapePlacementLeftButtonDown = true;
      this.addShapePlacementLeftDragBeyondThreshold = false;
      this.addShapePlacementLeftDownClientX = evt.clientX;
      this.addShapePlacementLeftDownClientY = evt.clientY;
    },
    onAddShapePlacementLeftPointerUp(pointerInfo) {
      const evt = pointerInfo.event;
      if (!evt || evt.button !== 0) {
        return;
      }
      if (!this.addShapePlacementLeftButtonDown) {
        return;
      }
      this.addShapePlacementLeftButtonDown = false;
      const suppressCommit = this.addShapePlacementLeftDragBeyondThreshold;
      this.addShapePlacementLeftDragBeyondThreshold = false;
      if (suppressCommit) {
        this.updateAddShapePlacementFromPointerMove();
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
      if (this.addShapePlacementSubStep === "plane") {
        const planeHit = this.customDrawIntersectRayWithZPlane(ray, 0);
        if (!planeHit) {
          this.updateAddShapePlacementFromPointerMove();
          return;
        }
        const snapped = this.customDrawSnapXYOnZPlane(planeHit, 0);
        this.addShapePlacementPendingX = snapped.x;
        this.addShapePlacementPendingY = snapped.y;
        this.addShapePlacementSubStep = "height";
        this.addShapePlacementRebuildZAxisRay(snapped.x, snapped.y);
        this.updateAddShapePlacementFromPointerMove();
        return;
      }
      const zRaw = this.customDrawClosestWorldZOnZAxisLine(
        ray,
        this.addShapePlacementPendingX,
        this.addShapePlacementPendingY
      );
      if (zRaw === null || !Number.isFinite(zRaw)) {
        this.updateAddShapePlacementFromPointerMove();
        return;
      }
      const zSnap = this.customDrawSnapZ(zRaw);
      const position = new Vector3(
        this.addShapePlacementPendingX,
        this.addShapePlacementPendingY,
        zSnap
      );
      this.commitShapeAt(position);
      this.addShapePlacementSubStep = "plane";
      if (this.addShapePlacementZRayMesh && !this.addShapePlacementZRayMesh.isDisposed()) {
        this.addShapePlacementZRayMesh.dispose();
        this.addShapePlacementZRayMesh = null;
      }
      this.updateAddShapePlacementFromPointerMove();
    },
    confirmShape() {
      if (!this.scene || this.shapePlacementMode) {
        return;
      }
      const f = this.shapeForm;
      const pos = new Vector3(
        Number(f.posX) || 0,
        Number(f.posY) || 0,
        Number(f.posZ) || 0
      );
      this.commitShapeAt(pos);
    },
    commitShapeAt(position) {
      if (!this.scene) {
        return;
      }
      this.pushGlobalUndoBeforeMutation(
        createOperationMeta("create", OPERATION_TYPE_LABELS.create, { scope: "shape" })
      );
      const f = this.shapeForm;
      const idx = this.meshIndex;
      let name;
      if (f.kind === "cube") {
        name = `shape-box-${idx}`;
      } else if (f.kind === "sphere") {
        name = `shape-sphere-${idx}`;
      } else if (f.kind === "ellipsoid") {
        name = `shape-ellipsoid-${idx}`;
      } else if (isPrimitiveShapeKind(f.kind)) {
        name = allocatePrimitiveShapeName(f.kind, idx);
      } else {
        name = `shape-poly-${idx}`;
      }
      const mesh = this.buildShapeMeshAt(name, position);
      const shapeSpec = {
        kind: f.kind,
        color: f.color,
        fillType: FILL_TYPE_SOLID,
        fillOpacity: DEFAULT_FILL_OPACITY,
        boxW: f.boxW,
        boxH: f.boxH,
        boxD: f.boxD,
        sphereRadius: f.sphereRadius,
        ellipsoidRx: f.ellipsoidRx,
        ellipsoidRy: f.ellipsoidRy,
        ellipsoidRz: f.ellipsoidRz,
        polyType: f.polyType,
        polySize: f.polySize,
        ...pickPrimitiveParams(f)
      };
      mesh.metadata = { ...(mesh.metadata || {}), shapeSpec };
      this.applyShapeFillFromSpec(mesh, shapeSpec);
      this.meshIndex += 1;
      this.syncSceneHierarchyFromMeshes();
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
    },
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
      if (!mesh || this.isBabylonDisposed(mesh)) {
        return false;
      }
      return isUserShapeMesh(mesh);
    },
    /** Babylon 资源是否已销毁（兼容 isDisposed 方法或布尔属性） */
    isBabylonDisposed(resource) {
      if (!resource) {
        return true;
      }
      if (typeof resource.isDisposed === "function") {
        return resource.isDisposed();
      }
      return !!resource.isDisposed;
    },
    disposeBabylonResource(resource) {
      if (!resource || this.isBabylonDisposed(resource)) {
        return;
      }
      if (typeof resource.dispose === "function") {
        resource.dispose();
      }
    },
    isAnyTransformDragging() {
      return !!(
        this.translateDragState ||
        this.rotateDragState ||
        this.scaleDragState ||
        this.lightDragState ||
        this.isDragSelecting
      );
    },
    detachCameraForDrag() {
      if (this.camera) {
        this.camera.detachControl();
      }
    },
    ensureCameraControl() {
      const canvas = this.$refs.renderCanvas;
      if (!this.camera || !canvas) {
        return;
      }
      if (this.isAnyTransformDragging() || this.activeToolId === "custom-draw") {
        return;
      }
      this.attachCameraControls(canvas);
    },
    shouldShowShapeVertexHandles() {
      if (this.activeToolId === "translate") {
        return true;
      }
      return this.hasEditableVertexShapeSelected();
    },
    hasEditableVertexShapeSelected() {
      if (this.selectedMeshNames.length !== 1 || !this.scene) {
        return false;
      }
      const mesh = this.getMeshByName(this.selectedMeshNames[0]);
      if (!mesh || mesh.isDisposed() || !this.isShapeMesh(mesh)) {
        return false;
      }
      return shapeHasEditableVertices(mesh.metadata?.shapeSpec);
    },
    /** 卸载平移坐标轴（保留端点小球，供属性面板端点编辑使用） */
    teardownTranslateGizmo() {
      this.translateVertexPressCandidate = null;
      this.translateDragState = null;
      this.hoveredTranslateAxis = null;
      if (this.translateGizmoRoot && !this.translateGizmoRoot.isDisposed()) {
        this.setTranslateGizmoVisible(false);
      }
      if (this.activeToolId !== "translate") {
        this.ensureCameraControl();
      }
    },
    /** 卸载几何端点小球与端点选中状态 */
    teardownShapeVertexHandleSession() {
      this.translateVertexTarget = null;
      this.hoveredTranslateVertexKey = null;
      this.customShapeVertexTranslateState = 0;
      this.disposeTranslateVertexHandles();
    },
    /** 离开平移工具：卸载坐标轴与端点小球 */
    teardownTranslateToolSession() {
      this.teardownTranslateGizmo();
      this.teardownShapeVertexHandleSession();
    },
    /** 强制回到状态 0（销毁全部端点小球） */
    resetCustomShapeVertexTranslateToState0() {
      this.teardownTranslateToolSession();
      this.ensureCameraControl();
    },
    /** 端点手柄是否可复用（同形状、同顶点数、网格未销毁） */
    canReuseTranslateVertexHandles(ctx) {
      if (!ctx?.mesh || !this.translateVertexHandleMeshes?.length) {
        return false;
      }
      if (this.translateVertexHandlesOwnerMesh !== ctx.mesh.name) {
        return false;
      }
      if (this.translateVertexHandleMeshes.length !== ctx.localVerts.length) {
        return false;
      }
      return this.translateVertexHandleMeshes.every(
        (m) => m && !this.isBabylonDisposed(m)
      );
    },
    /** 同步端点手柄位置与外观（不重建几何体） */
    syncTranslateVertexHandlesFromContext(ctx) {
      if (!ctx) {
        return false;
      }
      this.syncTranslateVertexHandlePositions();
      this.applyTranslateVertexHandleVisualState(
        this.getTranslateVertexHandleDiameter(ctx.mesh)
      );
      return true;
    },
    /** 进入/刷新平移工具或选中可编辑端点形状：按状态 0/1/2 装载或更新端点小球 */
    refreshShapeVertexHandleSession({ forceRebuild = false } = {}) {
      if (!this.shouldShowShapeVertexHandles()) {
        this.teardownShapeVertexHandleSession();
        return;
      }
      if (this.activeToolId === "translate") {
        this.ensureTranslateGizmo();
      }
      if (!this.hasSelection) {
        this.customShapeVertexTranslateState = 0;
        this.disposeTranslateVertexHandles();
        if (this.activeToolId === "translate") {
          this.setTranslateGizmoVisible(false);
        }
        return;
      }
      const next = this.computeCustomShapeVertexTranslateState();
      this.customShapeVertexTranslateState = next;
      if (next === 0) {
        this.translateVertexTarget = null;
        this.hoveredTranslateVertexKey = null;
        this.disposeTranslateVertexHandles();
      } else {
        if (next === 1) {
          this.translateVertexTarget = null;
          this.hoveredTranslateVertexKey = null;
        }
        const ctx = this.getTranslateVertexHandleContext();
        if (!forceRebuild && ctx && this.canReuseTranslateVertexHandles(ctx)) {
          this.syncTranslateVertexHandlesFromContext(ctx);
        } else if (!this.rebuildCustomShapeVertexHandles()) {
          this.$nextTick(() => {
            if (
              this.shouldShowShapeVertexHandles() &&
              this.computeCustomShapeVertexTranslateState() > 0
            ) {
              this.rebuildCustomShapeVertexHandles();
              if (this.activeToolId === "translate") {
                this.repositionTranslateGizmo();
              }
            }
          });
        }
      }
      if (this.activeToolId === "translate") {
        this.repositionTranslateGizmo();
      }
    },
    refreshTranslateToolSession(opts) {
      this.refreshShapeVertexHandleSession(opts);
    },
    /** 根据当前工具与选择计算目标状态 */
    computeCustomShapeVertexTranslateState() {
      if (
        !this.shouldShowShapeVertexHandles() ||
        this.selectedMeshNames.length !== 1 ||
        !this.scene
      ) {
        return 0;
      }
      const mesh = this.getMeshByName(this.selectedMeshNames[0]);
      if (!mesh || mesh.isDisposed() || !this.isShapeMesh(mesh)) {
        return 0;
      }
      if (!shapeHasEditableVertices(mesh.metadata?.shapeSpec)) {
        return 0;
      }
      const target = this.translateVertexTarget;
      if (!target || target.meshName !== mesh.name) {
        return 1;
      }
      const idx = Number(target.vertexIndex);
      if (!Number.isFinite(idx)) {
        return 1;
      }
      const verts = getShapeLocalVertices(mesh.metadata.shapeSpec);
      if (idx < 0 || idx >= verts.length) {
        return 1;
      }
      return 2;
    },
    clearTranslateVertexTarget() {
      this.translateVertexTarget = null;
      this.hoveredTranslateVertexKey = null;
      if (this.shouldShowShapeVertexHandles()) {
        this.refreshShapeVertexHandleSession();
      }
    },
    clearSelection() {
      if (!this.selectedMeshNames.length) {
        return;
      }
      this.resetCustomShapeVertexTranslateToState0();
      this.selectedMeshNames = [];
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
      this.bumpAdjustPanelRevision();
    },
    setSelectedMeshes(meshes, { additive = false } = {}) {
      let nextNames = meshes.filter((m) => this.isShapeMesh(m)).map((m) => m.name);
      if (!additive) {
        nextNames = [...new Set(nextNames)];
      } else {
        nextNames = [...new Set([...this.selectedMeshNames, ...nextNames])];
      }
      const nextSingle = nextNames.length === 1 ? nextNames[0] : null;
      const keepVertexTarget =
        nextSingle && this.translateVertexTarget?.meshName === nextSingle;
      if (!keepVertexTarget) {
        this.translateVertexTarget = null;
        this.hoveredTranslateVertexKey = null;
      }
      this.selectedMeshNames = nextNames;
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
      this.bumpAdjustPanelRevision();
    },
    removeSelectedMeshByName(name) {
      if (this.translateVertexTarget?.meshName === name) {
        this.translateVertexTarget = null;
        this.hoveredTranslateVertexKey = null;
      }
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
        if (typeof mesh.refreshBoundingInfo === "function") {
          mesh.refreshBoundingInfo();
        }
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
    getGizmoAnchorPosition() {
      const vertexAnchor = this.getActiveTranslateVertexWorldPosition();
      if (vertexAnchor && this.isFiniteVector3(vertexAnchor)) {
        return vertexAnchor;
      }
      const bounds = this.getSelectionWorldBounds();
      if (bounds) {
        const corner = new Vector3(bounds.max.x, bounds.max.y, bounds.max.z);
        if (this.isFiniteVector3(corner)) {
          return corner;
        }
        if (this.isFiniteVector3(bounds.center)) {
          return bounds.center.clone();
        }
      }
      const meshes = this.getSelectedMeshes();
      if (meshes.length === 1 && this.isFiniteVector3(meshes[0].position)) {
        return meshes[0].position.clone();
      }
      return null;
    },
    isFiniteVector3(v) {
      return (
        !!v &&
        Number.isFinite(v.x) &&
        Number.isFinite(v.y) &&
        Number.isFinite(v.z)
      );
    },
    getActiveTranslateVertexWorldPosition() {
      const dragPreview = this.translateDragState?.vertexDrag?.previewWorld;
      if (dragPreview && this.isFiniteVector3(dragPreview)) {
        return dragPreview;
      }
      const target = this.translateVertexTarget;
      if (!target || this.customShapeVertexTranslateState !== 2) {
        return null;
      }
      if (this.selectedMeshNames.length !== 1 || this.selectedMeshNames[0] !== target.meshName) {
        return null;
      }
      return this.getShapeVertexWorldPosition(target.meshName, target.vertexIndex);
    },
    getTranslateVertexHandleMesh(meshName, vertexIndex) {
      const idx = Number(vertexIndex);
      return (this.translateVertexHandleMeshes || []).find(
        (m) =>
          m &&
          !m.isDisposed() &&
          m.metadata?.targetMeshName === meshName &&
          Number(m.metadata.vertexIndex) === idx
      );
    },
    getShapeVertexWorldPosition(meshName, vertexIndex) {
      const mesh = this.getMeshByName(meshName);
      if (!mesh) {
        return null;
      }
      const spec = mesh.metadata?.shapeSpec;
      if (!shapeHasEditableVertices(spec)) {
        return null;
      }
      const localVerts = getShapeLocalVertices(spec);
      if (vertexIndex < 0 || vertexIndex >= localVerts.length) {
        return null;
      }
      mesh.computeWorldMatrix(true);
      return Vector3.TransformCoordinates(localVerts[vertexIndex], mesh.getWorldMatrix());
    },
    ensureShapeSpecLocalVertices(mesh) {
      const meta = mesh.metadata || (mesh.metadata = {});
      const spec = meta.shapeSpec || (meta.shapeSpec = {});
      const localVerts = getShapeLocalVertices(spec);
      if (localVerts.length) {
        writeShapeLocalVerticesToSpec(spec, localVerts);
      }
      return localVerts;
    },
    applyShapeVertexEdit(mesh, localVerts) {
      if (!this.scene || !mesh || !localVerts?.length) {
        return null;
      }
      const color = this.getMeshDyeColorHex(mesh);
      const spec = mesh.metadata?.shapeSpec;
      const doubleSided = spec?.kind === "customMultiFaceSolid";
      const ghost = mesh.metadata?.userHidden === true && this.shouldShowHiddenAsGhost();
      const result = rebuildShapeMeshFromLocalVertices(this.scene, mesh, localVerts, {
        color,
        doubleSided,
        visibilityGhost: ghost,
        visibilityAlpha: VISIBILITY_TOOL_GHOST_ALPHA
      });
      if (!result?.mesh) {
        return null;
      }
      const next = result.mesh;
      this.applyShapeFillFromSpec(next, next.metadata?.shapeSpec, {
        doubleSided: result.doubleSided
      });
      const oldName = mesh.name;
      if (next.name !== oldName) {
        next.name = oldName;
      }
      if (this.selectedMeshNames.includes(mesh.name)) {
        this.selectedMeshNames = this.selectedMeshNames.map((n) =>
          n === mesh.name ? next.name : n
        );
      }
      if (this.translateVertexTarget?.meshName === mesh.name) {
        this.translateVertexTarget = {
          meshName: next.name,
          vertexIndex: this.translateVertexTarget.vertexIndex
        };
      }
      if (this.hoveredMeshName === mesh.name) {
        this.hoveredMeshName = next.name;
      }
      this.refreshMeshHighlights();
      return next;
    },
    applyTranslateVertexDragPreview(drag, newWorld) {
      if (!drag?.pendingLocalVerts || !newWorld) {
        return;
      }
      const mesh = this.getMeshByName(drag.meshName);
      if (!mesh) {
        return;
      }
      const vtxIdx = Number(drag.vertexIndex);
      if (!Number.isFinite(vtxIdx) || vtxIdx < 0 || vtxIdx >= drag.pendingLocalVerts.length) {
        return;
      }
      if (!drag.invWorldMatrix) {
        mesh.computeWorldMatrix(true);
        drag.invWorldMatrix = mesh.getWorldMatrix().clone().invert();
      }
      drag.pendingLocalVerts[vtxIdx] = Vector3.TransformCoordinates(
        newWorld,
        drag.invWorldMatrix
      );
      drag.previewWorld = newWorld.clone();
      drag.dirty = true;
      const sphere = this.getTranslateVertexHandleMesh(drag.meshName, vtxIdx);
      if (sphere) {
        sphere.position.copyFrom(newWorld);
      }
      if (
        this.customShapeVertexTranslateState === 2 &&
        this.translateGizmoRoot &&
        !this.translateGizmoRoot.isDisposed()
      ) {
        const scale = this.getGizmoScaleFactor(newWorld);
        this.translateGizmoRoot.position.copyFrom(newWorld);
        this.translateGizmoRoot.scaling.set(scale, scale, scale);
      }
    },
    commitPendingVertexDrag(drag, { skipSessionRefresh = false } = {}) {
      if (!drag?.dirty || !drag.pendingLocalVerts) {
        return null;
      }
      const mesh = this.getMeshByName(drag.meshName);
      if (!mesh) {
        return null;
      }
      const rebuilt = this.applyShapeVertexEdit(mesh, drag.pendingLocalVerts);
      drag.dirty = false;
      drag.invWorldMatrix = null;
      if (!skipSessionRefresh && rebuilt && this.shouldShowShapeVertexHandles()) {
        const ctx = this.getTranslateVertexHandleContext();
        if (ctx && this.canReuseTranslateVertexHandles(ctx)) {
          this.syncTranslateVertexHandlesFromContext(ctx);
          if (this.activeToolId === "translate") {
            this.repositionTranslateGizmo();
          }
        } else {
          this.refreshShapeVertexHandleSession({ forceRebuild: true });
        }
        if (this.customShapeVertexTranslateState === 2) {
          this.hydrateAdjustVertexCoordsFromTarget();
        }
      }
      return rebuilt;
    },
    invalidateTranslateVertexHandles() {
      this.disposeTranslateVertexHandleMeshesOnly();
      this.translateVertexHandlesOwnerMesh = null;
    },
    disposeTranslateVertexHandleMeshesOnly() {
      if (this.translateVertexHandleMeshes?.length) {
        this.translateVertexHandleMeshes.forEach((m) => {
          if (m && !this.isBabylonDisposed(m)) {
            m.material = null;
            m.dispose(false, false);
          }
        });
      }
      this.translateVertexHandleMeshes = [];
    },
    disposeTranslateVertexHandles() {
      this.invalidateTranslateVertexHandles();
      this.disposeBabylonResource(this.translateVertexHandleMaterial);
      this.translateVertexHandleMaterial = null;
    },
    ensureTranslateVertexHandleMaterial() {
      if (!this.scene) {
        return null;
      }
      const existing = this.translateVertexHandleMaterial;
      if (existing && !this.isBabylonDisposed(existing)) {
        return existing;
      }
      this.translateVertexHandleMaterial = null;
      const mat = markRaw(
        new StandardMaterial("translate-vertex-handle-mat", this.scene)
      );
      const pink = new Color3(1, 0.45, 0.72);
      mat.diffuseColor = pink;
      mat.emissiveColor = pink.scale(0.85);
      mat.specularColor = new Color3(0.1, 0.1, 0.1);
      mat.disableDepthWrite = true;
      mat.depthFunction = Engine.ALWAYS;
      this.translateVertexHandleMaterial = mat;
      return mat;
    },
    translateVertexHandleKey(meshName, index) {
      return `${meshName}#${index}`;
    },
    /** 端点手柄缩放基准：用选中形状包围盒中心，避免与 gizmo 锚点互相调用 */
    getTranslateVertexHandleScaleAnchor(mesh) {
      const bounds = this.getSelectionWorldBounds();
      if (bounds?.center) {
        return bounds.center;
      }
      if (mesh) {
        mesh.computeWorldMatrix(true);
        return mesh.getBoundingInfo().boundingBox.centerWorld.clone();
      }
      return null;
    },
    getTranslateVertexHandleDiameter(mesh) {
      const anchor = this.getTranslateVertexHandleScaleAnchor(mesh);
      if (!anchor) {
        return TRANSLATE_VERTEX_HANDLE_DIAM;
      }
      const scale = this.getGizmoScaleFactor(anchor);
      return Math.max(TRANSLATE_VERTEX_HANDLE_DIAM * scale, 0.06);
    },
    getTranslateVertexHandleContext() {
      if (
        !this.scene ||
        !this.shouldShowShapeVertexHandles() ||
        this.selectedMeshNames.length !== 1
      ) {
        return null;
      }
      const mesh = this.getMeshByName(this.selectedMeshNames[0]);
      if (!mesh || mesh.isDisposed() || !this.isShapeMesh(mesh)) {
        return null;
      }
      const spec = mesh.metadata?.shapeSpec;
      if (!shapeHasEditableVertices(spec)) {
        return null;
      }
      const localVerts = this.ensureShapeSpecLocalVertices(mesh);
      if (!localVerts.length) {
        return null;
      }
      const mat = this.ensureTranslateVertexHandleMaterial();
      if (!mat) {
        return null;
      }
      return { mesh, localVerts, mat };
    },
    applyTranslateVertexHandleVisualState(diameter) {
      const activeKey = this.translateVertexTarget
        ? this.translateVertexHandleKey(
            this.translateVertexTarget.meshName,
            this.translateVertexTarget.vertexIndex
          )
        : null;
      const base = Math.max(diameter, 0.06);
      this.translateVertexHandleMeshes.forEach((sphere) => {
        if (!sphere || sphere.isDisposed() || !sphere.metadata) {
          return;
        }
        const key = this.translateVertexHandleKey(
          sphere.metadata.targetMeshName,
          sphere.metadata.vertexIndex
        );
        const isActive =
          this.customShapeVertexTranslateState === 2 && activeKey === key;
        const isHovered = this.hoveredTranslateVertexKey === key;
        sphere.isVisible = true;
        sphere.isPickable = true;
        const builtDiam = Math.max(Number(sphere.metadata.baseDiameter) || base, 0.06);
        const sizeScale = base / builtDiam;
        const hoverScale = isActive || isHovered ? 1.28 : 1;
        const s = sizeScale * hoverScale;
        sphere.scaling.set(s, s, s);
      });
    },
    syncTranslateVertexHandlePositions() {
      if (this.translateDragState?.vertexDrag) {
        return;
      }
      const ctx = this.getTranslateVertexHandleContext();
      if (!ctx) {
        return;
      }
      const { mesh, localVerts } = ctx;
      mesh.computeWorldMatrix(true);
      const wm = mesh.getWorldMatrix();
      this.translateVertexHandleMeshes.forEach((sphere) => {
        if (!sphere || sphere.isDisposed() || !sphere.metadata) {
          return;
        }
        if (sphere.metadata.targetMeshName !== mesh.name) {
          return;
        }
        const index = Number(sphere.metadata.vertexIndex);
        if (!Number.isFinite(index) || index < 0 || index >= localVerts.length) {
          return;
        }
        const world = Vector3.TransformCoordinates(localVerts[index], wm);
        sphere.position.copyFrom(world);
      });
    },
    repositionTranslateGizmo() {
      this.ensureTranslateGizmo();
      if (
        !this.translateGizmoRoot ||
        this.translateGizmoRoot.isDisposed() ||
        this.activeToolId !== "translate"
      ) {
        return;
      }
      if (!this.hasSelection) {
        this.setTranslateGizmoVisible(false);
        return;
      }
      let anchor = this.getGizmoAnchorPosition();
      if (!anchor || !this.isFiniteVector3(anchor)) {
        const meshes = this.getSelectedMeshes();
        if (meshes[0] && this.isFiniteVector3(meshes[0].position)) {
          anchor = meshes[0].position.clone();
        }
      }
      if (!anchor) {
        this.setTranslateGizmoVisible(false);
        return;
      }
      const scale = this.getGizmoScaleFactor(anchor);
      this.translateGizmoRoot.position.copyFrom(anchor);
      this.translateGizmoRoot.scaling.set(scale, scale, scale);
      this.setTranslateGizmoVisible(true);
    },
    selectTranslateVertexTarget(vertexHit) {
      if (!vertexHit) {
        return;
      }
      const vertexIndex = Number(vertexHit.vertexIndex);
      if (!Number.isFinite(vertexIndex)) {
        return;
      }
      const meshName = vertexHit.meshName;
      if (
        this.translateVertexTarget?.meshName === meshName &&
        Number(this.translateVertexTarget?.vertexIndex) === vertexIndex
      ) {
        return;
      }
      if (this.translateDragState) {
        this.stopTranslateDrag();
      }
      this.translateVertexTarget = { meshName, vertexIndex };
      this.hoveredTranslateVertexKey = this.translateVertexHandleKey(meshName, vertexIndex);
      this.customShapeVertexTranslateState = 2;
      this.hydrateAdjustVertexCoordsFromTarget();
      this.bumpAdjustPanelRevision();
      const ctx = this.getTranslateVertexHandleContext();
      if (ctx && this.canReuseTranslateVertexHandles(ctx)) {
        this.syncTranslateVertexHandlesFromContext(ctx);
        if (this.activeToolId === "translate") {
          this.repositionTranslateGizmo();
        }
        return;
      }
      this.refreshShapeVertexHandleSession({ forceRebuild: true });
    },
    /** 每次进入平移或重选形状时完整重建端点小球 */
    rebuildCustomShapeVertexHandles() {
      const ctx = this.getTranslateVertexHandleContext();
      if (!ctx || !this.scene) {
        return false;
      }
      const { mesh, localVerts, mat } = ctx;
      const diam = this.getTranslateVertexHandleDiameter(mesh);
      mesh.computeWorldMatrix(true);
      const wm = mesh.getWorldMatrix();
      this.translateVertexHandleSerial += 1;
      const serial = this.translateVertexHandleSerial;
      const prevHandles = this.translateVertexHandleMeshes || [];
      const handles = [];
      try {
        localVerts.forEach((local, index) => {
          const world = Vector3.TransformCoordinates(local, wm);
          const sphere = MeshBuilder.CreateSphere(
            `translate-vtx-${mesh.name}-${index}-s${serial}`,
            { diameter: diam, segments: 10 },
            this.scene
          );
          sphere.position.copyFrom(world);
          sphere.material = mat;
          sphere.isPickable = true;
          sphere.isVisible = true;
          sphere.renderingGroupId = 2;
          sphere.metadata = {
            isTranslateVertexHandle: true,
            isTransformGizmo: true,
            kind: "translate-vertex",
            targetMeshName: mesh.name,
            vertexIndex: index,
            baseDiameter: diam
          };
          handles.push(markRaw(sphere));
        });
        this.translateVertexHandleMeshes = handles;
        this.translateVertexHandlesOwnerMesh = mesh.name;
        prevHandles.forEach((m) => {
          if (m && !this.isBabylonDisposed(m)) {
            m.material = null;
            m.dispose(false, false);
          }
        });
      } catch (err) {
        handles.forEach((m) => {
          if (m && !this.isBabylonDisposed(m)) {
            m.material = null;
            m.dispose(false, false);
          }
        });
        throw err;
      }
      this.applyTranslateVertexHandleVisualState(diam);
      return true;
    },
    updateTranslateVertexHandles() {
      if (!this.rebuildCustomShapeVertexHandles()) {
        this.syncTranslateVertexHandlePositions();
      }
    },
    refreshTranslateVertexHandleScales() {
      if (!this.translateVertexHandleMeshes?.length) {
        return;
      }
      const ctx = this.getTranslateVertexHandleContext();
      if (!ctx) {
        return;
      }
      this.syncTranslateVertexHandlePositions();
      this.applyTranslateVertexHandleVisualState(
        this.getTranslateVertexHandleDiameter(ctx.mesh)
      );
    },
    pickTranslateVertexHandleAtPointer(x, y) {
      if (!this.scene || !this.camera) {
        return null;
      }
      const predicate = (m) =>
        !!m &&
        !this.isBabylonDisposed(m) &&
        typeof m.isEnabled === "function" &&
        m.isEnabled() &&
        m.isPickable &&
        m.metadata?.isTranslateVertexHandle;
      const hits = this.scene.multiPick(x, y, predicate, this.camera);
      if (!hits?.length) {
        return null;
      }
      const sorted = hits
        .filter((h) => h?.hit && h.pickedMesh)
        .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
      const mesh = sorted[0]?.pickedMesh;
      if (!mesh?.metadata) {
        return null;
      }
      return {
        meshName: mesh.metadata.targetMeshName,
        vertexIndex: Number(mesh.metadata.vertexIndex)
      };
    },
    /** 旋转：锚点在选中集合包围盒中心（世界坐标），轴线过中心 */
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
      this.updateTranslateGizmo({ fullSession: false });
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
    },
    ensureTranslateGizmo() {
      if (!this.scene) {
        return;
      }
      if (this.translateGizmoRoot && !this.translateGizmoRoot.isDisposed()) {
        return;
      }
      this.translateGizmoRoot = null;
      this.translateAxisMap = {};
      Object.values(this.translateAxisMaterials || {}).forEach((mat) => {
        this.disposeBabylonResource(mat);
      });
      this.translateAxisMaterials = {};
      const root = new Mesh("translate-gizmo-root", this.scene);
      root.isPickable = false;
      root.renderingGroupId = 2;
      root.metadata = { isTranslateGizmo: true, isTransformGizmo: true, kind: "translate" };
      root.setEnabled(false);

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
        this.translateAxisMaterials[key] = markRaw(mat);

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
      if (!this.translateGizmoRoot || this.translateGizmoRoot.isDisposed()) {
        return;
      }
      this.translateGizmoRoot.setEnabled(visible);
      Object.values(this.translateAxisMap || {}).forEach((parts) => {
        (parts || []).forEach((part) => {
          if (part && !part.isDisposed()) {
            part.setEnabled(visible);
            part.isVisible = visible;
          }
        });
      });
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
    updateTranslateGizmo({ fullSession = true } = {}) {
      if (this.activeToolId !== "translate") {
        this.teardownTranslateGizmo();
        if (this.shouldShowShapeVertexHandles()) {
          if (fullSession) {
            this.refreshShapeVertexHandleSession();
          } else if (this.customShapeVertexTranslateState > 0) {
            this.refreshTranslateVertexHandleScales();
          }
        } else {
          this.teardownShapeVertexHandleSession();
        }
        return;
      }
      if (fullSession) {
        this.refreshShapeVertexHandleSession();
        return;
      }
      this.ensureTranslateGizmo();
      if (!this.hasSelection) {
        this.setTranslateGizmoVisible(false);
        return;
      }
      this.repositionTranslateGizmo();
      if (this.customShapeVertexTranslateState > 0) {
        this.refreshTranslateVertexHandleScales();
      }
    },
    /** 与旋转环相同：multiPick 仅测指定 kind 的 gizmo，避免被大物体外壳抢先命中 */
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
    /** 旋转工具角度步长（弧度），与工具细节中的「度」一致 */
    getRotateAngleStepRadians() {
      const deg = Math.max(0.1, Number(this.rotateAngleStepDeg) || 45);
      return (deg * Math.PI) / 180;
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
    buildVertexSphereDragState() {
      if (this.customShapeVertexTranslateState !== 2 || !this.translateVertexTarget) {
        return null;
      }
      const target = this.translateVertexTarget;
      const mesh = this.getMeshByName(target.meshName);
      if (!mesh || this.selectedMeshNames.length !== 1 || this.selectedMeshNames[0] !== mesh.name) {
        return null;
      }
      const spec = mesh.metadata?.shapeSpec;
      const pendingLocalVerts = getShapeLocalVertices(spec).map((v) => v.clone());
      const idx = Number(target.vertexIndex);
      if (!Number.isFinite(idx) || idx < 0 || idx >= pendingLocalVerts.length) {
        return null;
      }
      mesh.computeWorldMatrix(true);
      const worldMatrix = mesh.getWorldMatrix();
      const startWorld = Vector3.TransformCoordinates(pendingLocalVerts[idx], worldMatrix);
      const camForward = this.camera.getForwardRay().direction.normalize();
      const planeNormal = camForward;
      const ray = this.scene.createPickingRay(
        this.scene.pointerX,
        this.scene.pointerY,
        Matrix.IdentityReadOnly,
        this.camera
      );
      const startPickWorld =
        this.rayPlaneIntersection(ray, startWorld, planeNormal) || startWorld.clone();
      return {
        axis: null,
        axisVector: null,
        planePoint: startWorld,
        planeNormal,
        startScalar: 0,
        targets: [],
        vertexDrag: {
          mode: "sphere",
          meshName: mesh.name,
          vertexIndex: idx,
          pendingLocalVerts,
          invWorldMatrix: worldMatrix.clone().invert(),
          startWorld,
          startPickWorld: startPickWorld.clone(),
          previewWorld: startWorld.clone(),
          dirty: false
        }
      };
    },
    buildTranslateDragState(axis) {
      if (!this.scene || !this.camera || !this.translateGizmoRoot) {
        return null;
      }
      const axisVector = this.getAxisVector(axis);
      const pivot = this.getGizmoAnchorPosition()?.clone();
      if (!pivot) {
        return null;
      }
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
      if (this.customShapeVertexTranslateState === 2 && this.translateVertexTarget) {
        const vertexTarget = this.translateVertexTarget;
        const mesh = this.getMeshByName(vertexTarget.meshName);
        if (mesh && this.selectedMeshNames.length === 1 && this.selectedMeshNames[0] === mesh.name) {
          const spec = mesh.metadata?.shapeSpec;
          const pendingLocalVerts = getShapeLocalVertices(spec).map((v) => v.clone());
          const idx = Number(vertexTarget.vertexIndex);
          if (Number.isFinite(idx) && idx >= 0 && idx < pendingLocalVerts.length) {
            mesh.computeWorldMatrix(true);
            const worldMatrix = mesh.getWorldMatrix();
            const startWorld = Vector3.TransformCoordinates(
              pendingLocalVerts[idx],
              worldMatrix
            );
            return {
              axis,
              axisVector,
              planePoint: pivot,
              planeNormal,
              startScalar,
              targets: [],
              vertexDrag: {
                mode: "axis",
                meshName: mesh.name,
                vertexIndex: idx,
                pendingLocalVerts,
                invWorldMatrix: worldMatrix.clone().invert(),
                startWorld,
                previewWorld: startWorld.clone(),
                dirty: false
              }
            };
          }
        }
      }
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
        targets,
        vertexDrag: null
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
      const step = Math.max(1e-6, Number(this.translateMoveStep) || 0.5);
      const snapped = Math.round(scalar / step) * step;
      if (state.vertexDrag) {
        const drag = state.vertexDrag;
        if (drag.mode === "sphere") {
          const point = this.rayPlaneIntersection(ray, drag.planePoint, drag.planeNormal);
          if (point) {
            const delta = point.subtract(drag.startPickWorld);
            const newWorld = drag.startWorld.add(delta);
            this.applyTranslateVertexDragPreview(drag, newWorld);
          }
        } else {
          const newWorld = drag.startWorld.add(state.axisVector.scale(snapped));
          this.applyTranslateVertexDragPreview(drag, newWorld);
        }
      } else {
        state.targets.forEach(({ mesh, startPos }) => {
          mesh.position = startPos.add(state.axisVector.scale(snapped));
        });
        this.repositionTranslateGizmo();
      }
      this.bumpAdjustPanelRevision();
    },
    stopTranslateDrag() {
      const drag = this.translateDragState?.vertexDrag;
      const hadDirtyVertex = !!drag?.dirty;
      if (hadDirtyVertex) {
        this.commitPendingVertexDrag(drag, { skipSessionRefresh: true });
        if (this.shouldShowShapeVertexHandles()) {
          const ctx = this.getTranslateVertexHandleContext();
          if (ctx && this.canReuseTranslateVertexHandles(ctx)) {
            this.syncTranslateVertexHandlesFromContext(ctx);
          } else {
            this.refreshShapeVertexHandleSession({ forceRebuild: true });
          }
          if (this.activeToolId === "translate") {
            this.repositionTranslateGizmo();
          } else if (this.customShapeVertexTranslateState === 2) {
            this.hydrateAdjustVertexCoordsFromTarget();
          }
        }
      }
      this.translateDragState = null;
      this.translateVertexPressCandidate = null;
      this.bumpAdjustPanelRevision();
      this.ensureCameraControl();
    },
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
      const state = this.rotateDragState;
      state.accumAngle += move;
      const stepRad = this.getRotateAngleStepRadians();
      const snapped = Math.round(state.accumAngle / stepRad) * stepRad;
      const dAngle = snapped - state.appliedSnappedAngle;
      state.appliedSnappedAngle = snapped;
      if (Math.abs(dAngle) < 1e-12) {
        return;
      }
      const axis = this.getAxisVector(state.axis);
      const pivot = state.pivot;
      state.targets.forEach(({ mesh }) => {
        mesh.rotateAround(pivot, axis, dAngle);
      });
      this.updateRotateGizmo();
      this.bumpAdjustPanelRevision();
    },
    stopRotateDrag() {
      this.rotateDragState = null;
      this.bumpAdjustPanelRevision();
      this.ensureCameraControl();
    },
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
      this.ensureCameraControl();
    },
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
    /**
     * 在选中包围盒中心（世界坐标）为支点，沿世界 X/Y/Z 施加轴对齐缩放，
     * 将结果写回网格的平移、四元数旋转与局部缩放（与缩放手柄视觉一致）。
     */
    applyWorldPivotScaleToMesh(mesh, worldMatrixAtStart, pivotWorld, cum) {
      if (!mesh || !worldMatrixAtStart || !pivotWorld || !cum) {
        return;
      }
      const sx = Math.max(1e-8, cum.x);
      const sy = Math.max(1e-8, cum.y);
      const sz = Math.max(1e-8, cum.z);
      const px = pivotWorld.x;
      const py = pivotWorld.y;
      const pz = pivotWorld.z;
      // 世界空间轴对齐缩放 + 平移补偿，使支点 pivot 在缩放前后不变
      const pivotScale = Matrix.FromValues(
        sx,
        0,
        0,
        0,
        0,
        sy,
        0,
        0,
        0,
        0,
        sz,
        0,
        (1 - sx) * px,
        (1 - sy) * py,
        (1 - sz) * pz,
        1
      );
      // Babylon：A.multiply(B) 的结果为 B * A，故此处为 pivotScale * worldAtStart
      const newWorld = worldMatrixAtStart.multiply(pivotScale);
      const scale = new Vector3();
      const rot = new Quaternion();
      const pos = new Vector3();
      if (!newWorld.decompose(scale, rot, pos)) {
        return;
      }
      mesh.position.copyFrom(pos);
      rot.normalize();
      mesh.rotationQuaternion = rot.clone();
      mesh.rotation.set(0, 0, 0);
      mesh.scaling.set(
        Math.max(1e-8, Math.abs(scale.x)),
        Math.max(1e-8, Math.abs(scale.y)),
        Math.max(1e-8, Math.abs(scale.z))
      );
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
      const pivotWorld = this.scaleDragState.pivotWorld;
      const factor = 1 + delta;
      if (Math.abs(factor - 1) < 1e-9) {
        return;
      }
      const step = Math.max(1e-6, Number(this.scaleMultiplierStep) || 0.1);
      const minFactor = 0.05;
      this.scaleDragState.targets.forEach((t) => {
        const { mesh, worldMatrixAtStart } = t;
        if (axis === "x") {
          t.rawCum.x *= factor;
          t.cum.x = Math.max(minFactor, Math.round(t.rawCum.x / step) * step);
        } else if (axis === "y") {
          t.rawCum.y *= factor;
          t.cum.y = Math.max(minFactor, Math.round(t.rawCum.y / step) * step);
        } else {
          t.rawCum.z *= factor;
          t.cum.z = Math.max(minFactor, Math.round(t.rawCum.z / step) * step);
        }
        this.applyWorldPivotScaleToMesh(mesh, worldMatrixAtStart, pivotWorld, t.cum);
      });
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
      this.bumpAdjustPanelRevision();
    },
    stopScaleDrag() {
      this.scaleDragState = null;
      this.bumpAdjustPanelRevision();
      this.ensureCameraControl();
    },
    bumpAdjustPanelRevision() {
      this.adjustPanelRevision += 1;
      const typing =
        typeof document !== "undefined" &&
        (document.activeElement?.closest?.(".tool-details-adjust") ||
          document.activeElement?.closest?.(".properties-panel-body"));
      if (!typing) {
        this.hydrateAdjustFormFromSelection();
      } else if (this.customShapeVertexTranslateState === 2) {
        this.hydrateAdjustVertexCoordsFromTarget();
      }
    },
    syncDyeFillFromSelection() {
      const first = this.getSelectedMeshes()[0];
      this.dyeFillSyncLock = true;
      if (!first?.metadata?.shapeSpec) {
        this.dyeToolColor = "#64748b";
        this.dyeFillType = FILL_TYPE_SOLID;
        this.dyeFillOpacity = DEFAULT_FILL_OPACITY;
        this.dyeFillAngle = DEFAULT_FILL_ANGLE;
        this.dyeGradient = createDefaultGradientSpec();
        this.dyeGradientStopIndex = 0;
        this.dyeTextureId = "wood";
        this.dyeTextureUrl = "";
        this.dyeTextureWidth = 0;
        this.dyeTextureHeight = 0;
        this.dyeImageUrl = "";
        this.dyeImageWidth = 0;
        this.dyeImageHeight = 0;
      } else {
        const settings = readFillSettingsFromSpec(first.metadata.shapeSpec);
        this.dyeToolColor = settings.color;
        this.dyeFillType = settings.fillType;
        this.dyeFillOpacity = settings.fillOpacity;
        this.dyeFillAngle = settings.fillAngle;
        this.dyeGradient = settings.gradient;
        this.dyeGradientStopIndex = 0;
        this.dyeTextureId = settings.textureId;
        this.dyeTextureUrl = settings.textureUrl;
        this.dyeTextureWidth = settings.textureWidth;
        this.dyeTextureHeight = settings.textureHeight;
        this.dyeImageUrl = settings.imageUrl;
        this.dyeImageWidth = settings.imageWidth;
        this.dyeImageHeight = settings.imageHeight;
      }
      this.$nextTick(() => {
        this.dyeFillSyncLock = false;
      });
    },
    getCurrentDyeFillSettings() {
      return {
        fillType: this.dyeFillType,
        fillOpacity: this.dyeFillOpacity,
        fillAngle: this.dyeFillAngle,
        color: this.dyeToolColor,
        gradient: this.dyeGradient,
        textureId: this.dyeTextureId,
        textureUrl: this.dyeTextureUrl,
        textureWidth: this.dyeTextureWidth,
        textureHeight: this.dyeTextureHeight,
        imageUrl: this.dyeImageUrl,
        imageWidth: this.dyeImageWidth,
        imageHeight: this.dyeImageHeight
      };
    },
    /** 读取 data URL 图片像素尺寸 */
    readDataUrlImageSize(dataUrl) {
      return new Promise((resolve) => {
        if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) {
          resolve({ width: 0, height: 0 });
          return;
        }
        const img = new Image();
        img.onload = () => {
          resolve({
            width: img.naturalWidth || img.width || 0,
            height: img.naturalHeight || img.height || 0
          });
        };
        img.onerror = () => resolve({ width: 0, height: 0 });
        img.src = dataUrl;
      });
    },
    refreshShapeFillMaterialIfNeeded(mesh) {
      const spec = mesh?.metadata?.shapeSpec;
      if (!spec || !this.scene) {
        return;
      }
      const fillType = normalizeFillType(spec.fillType);
      if (fillType !== FILL_TYPE_TEXTURE && fillType !== FILL_TYPE_IMAGE) {
        return;
      }
      this.applyShapeFillFromSpec(mesh, spec, {
        doubleSided: spec.kind === "customMultiFaceSolid"
      });
    },
    getMeshDyeColorHex(mesh) {
      if (!mesh) {
        return "#64748b";
      }
      const spec = mesh.metadata?.shapeSpec?.color;
      if (typeof spec === "string" && spec.startsWith("#")) {
        return spec;
      }
      const dc = mesh.material?.diffuseColor;
      if (dc) {
        return color3ToHex(dc);
      }
      return "#64748b";
    },
onDyeColorInput(evt) {
      const v = evt?.target?.value;
      if (typeof v !== "string" || !v.startsWith("#")) {
        return;
      }
      this.dyeToolColor = v;
      this.applyDyeFillToSelection();
    },
    onDyeFillTypeChange(value) {
      this.dyeFillType = normalizeFillType(value);
      this.applyDyeFillToSelection();
    },
    onDyeFillOpacityChange(value) {
      this.dyeFillOpacity = Math.max(0, Math.min(100, Number(value) || 0));
      this.applyDyeFillToSelection();
    },
    onDyeFillAngleChange(value) {
      this.dyeFillAngle = normalizeFillAngle(value);
      this.applyDyeFillToSelection();
    },
    onDyeGradientChange(value) {
      this.dyeGradient = value;
      this.applyDyeFillToSelection();
    },
    onDyeTextureIdChange(value) {
      this.dyeTextureId = value;
      if (value !== CUSTOM_TEXTURE_ID) {
        this.dyeTextureUrl = "";
        this.dyeTextureWidth = 0;
        this.dyeTextureHeight = 0;
      }
      this.applyDyeFillToSelection();
    },
    onDyeTextureUpload(file) {
      if (!file) {
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        if (typeof reader.result !== "string") {
          return;
        }
        const size = await this.readDataUrlImageSize(reader.result);
        this.dyeTextureId = CUSTOM_TEXTURE_ID;
        this.dyeTextureUrl = reader.result;
        this.dyeTextureWidth = size.width;
        this.dyeTextureHeight = size.height;
        this.applyDyeFillToSelection();
      };
      reader.readAsDataURL(file);
    },
    onDyeImageUpload(file) {
      if (!file) {
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        if (typeof reader.result !== "string") {
          return;
        }
        const size = await this.readDataUrlImageSize(reader.result);
        this.dyeImageUrl = reader.result;
        this.dyeImageWidth = size.width;
        this.dyeImageHeight = size.height;
        this.applyDyeFillToSelection();
      };
      reader.readAsDataURL(file);
    },
    applyDyeFillToSelection() {
      if (
        this.dyeFillSyncLock ||
        !this.scene ||
        this.activeToolId !== "color" ||
        !this.hasSelection
      ) {
        return;
      }
      const settings = this.getCurrentDyeFillSettings();
      this.pushGlobalUndoBeforeMutation(
        createOperationMeta("dye", OPERATION_TYPE_LABELS.dye, {
          shapeNames: this.getSelectedMeshes().map((m) => m.name),
          scope: "shape"
        })
      );
      this.getSelectedMeshes().forEach((mesh) => {
        if (!this.isShapeMesh(mesh)) {
          return;
        }
        const meta = mesh.metadata || (mesh.metadata = {});
        if (!meta.shapeSpec) {
          meta.shapeSpec = { kind: "unknown", color: settings.color };
        }
        writeFillSettingsToSpec(meta.shapeSpec, settings);
        this.applyShapeFillFromSpec(mesh, meta.shapeSpec, {
          doubleSided: meta.shapeSpec.kind === "customMultiFaceSolid"
        });
      });
    },
    applyDyeColorToSelection() {
      this.applyDyeFillToSelection();
    },
    inferAdjustShapeKind(mesh) {
      const spec = mesh.metadata?.shapeSpec;
      if (spec?.kind === "customMultiFaceSolid") {
        return "customSolid";
      }
      if (spec?.kind === "customPolyline") {
        return "customPolyline";
      }
      const rawKind =
        typeof spec?.kind === "string" ? spec.kind.trim().toLowerCase() : "";
      if (rawKind === "cube" || rawKind === "box") {
        return "cube";
      }
      if (rawKind === "sphere" || rawKind === "ball") {
        return "sphere";
      }
      if (rawKind === "ellipsoid") {
        return "ellipsoid";
      }
      const primitiveKind = inferPrimitiveKindFromSpec(spec, mesh.name);
      if (primitiveKind) {
        return primitiveKind;
      }
      if (rawKind === "polyhedron" || rawKind === "poly") {
        return "polyhedron";
      }
      if (rawKind === "custommultifacesolid" || rawKind === "custom_multi_face_solid") {
        return "customSolid";
      }
      if (rawKind === "custompolyline" || rawKind === "custom_polyline") {
        return "customPolyline";
      }
      if (Number.isFinite(spec?.boxW) || Number.isFinite(spec?.boxH) || Number.isFinite(spec?.boxD)) {
        return "cube";
      }
      if (Number.isFinite(spec?.sphereRadius)) {
        return "sphere";
      }
      if (
        Number.isFinite(spec?.ellipsoidRx) ||
        Number.isFinite(spec?.ellipsoidRy) ||
        Number.isFinite(spec?.ellipsoidRz)
      ) {
        return "ellipsoid";
      }
      if (Number.isFinite(spec?.polyType) || Number.isFinite(spec?.polySize)) {
        return "polyhedron";
      }
      const n = (mesh.name || "").toLowerCase();
      if (n.includes("shape-box") || n.includes("shape-cube") || n.includes("box") || n.includes("cube")) {
        return "cube";
      }
      if (n.includes("shape-sphere") || n.includes("ball") || (n.includes("sphere") && !n.includes("ellipsoid"))) {
        return "sphere";
      }
      if (n.includes("shape-ellipsoid") || n.includes("ellipsoid")) {
        return "ellipsoid";
      }
      const primitiveFromName = inferPrimitiveKindFromSpec(null, mesh.name);
      if (primitiveFromName) {
        return primitiveFromName;
      }
      if (n.includes("shape-poly") || n.includes("polyhedron") || n.includes("poly")) {
        return "polyhedron";
      }
      return "unknown";
    },
    hydrateAdjustFormFromSelection() {
      if (this.selectedMeshNames.length !== 1 || !this.scene) {
        return;
      }
      if (
        typeof document !== "undefined" &&
        (document.activeElement?.closest?.(".tool-details-adjust") ||
          document.activeElement?.closest?.(".properties-panel-body"))
      ) {
        return;
      }
      const name = this.selectedMeshNames[0];
      const mesh = this.getMeshByName(name);
      if (!mesh) {
        return;
      }
      this.adjustForm.meshName = name;
      this.adjustForm.posX = mesh.position.x;
      this.adjustForm.posY = mesh.position.y;
      this.adjustForm.posZ = mesh.position.z;
      const euler = mesh.rotationQuaternion
        ? mesh.rotationQuaternion.toEulerAngles()
        : mesh.rotation;
      this.adjustForm.rotX = euler.x;
      this.adjustForm.rotY = euler.y;
      this.adjustForm.rotZ = euler.z;
      this.adjustForm.scaleX = mesh.scaling.x;
      this.adjustForm.scaleY = mesh.scaling.y;
      this.adjustForm.scaleZ = mesh.scaling.z;
      this.adjustForm.color = this.getMeshDyeColorHex(mesh);
      const spec = mesh.metadata?.shapeSpec;
      this.adjustForm.shapeKind = this.inferAdjustShapeKind(mesh);
      if (spec?.kind === "cube") {
        this.adjustForm.boxW = Math.max(0.01, Number(spec.boxW) || 1);
        this.adjustForm.boxH = Math.max(0.01, Number(spec.boxH) || 1);
        this.adjustForm.boxD = Math.max(0.01, Number(spec.boxD) || 1);
      } else if (this.adjustForm.shapeKind === "cube") {
        const bi = mesh.getBoundingInfo();
        const ex = bi?.boundingBox?.extendSize;
        this.adjustForm.boxW = ex ? Math.max(0.01, ex.x * 2) : 1;
        this.adjustForm.boxH = ex ? Math.max(0.01, ex.y * 2) : 1;
        this.adjustForm.boxD = ex ? Math.max(0.01, ex.z * 2) : 1;
      }
      if (spec?.kind === "sphere") {
        this.adjustForm.sphereRadius = Math.max(0.01, Number(spec.sphereRadius) || 0.5);
      } else if (this.adjustForm.shapeKind === "sphere") {
        const bi = mesh.getBoundingInfo();
        const ex = bi?.boundingBox?.extendSize;
        const r = ex ? Math.max(ex.x, ex.y, ex.z) : 0.5;
        this.adjustForm.sphereRadius = Math.max(0.01, r);
      }
      if (spec?.kind === "ellipsoid") {
        this.adjustForm.ellipsoidRx = Math.max(0.01, Number(spec.ellipsoidRx) || 0.5);
        this.adjustForm.ellipsoidRy = Math.max(0.01, Number(spec.ellipsoidRy) || 0.5);
        this.adjustForm.ellipsoidRz = Math.max(0.01, Number(spec.ellipsoidRz) || 0.8);
      } else if (this.adjustForm.shapeKind === "ellipsoid") {
        const bi = mesh.getBoundingInfo();
        const ex = bi?.boundingBox?.extendSize;
        this.adjustForm.ellipsoidRx = ex ? Math.max(0.01, ex.x) : 0.5;
        this.adjustForm.ellipsoidRy = ex ? Math.max(0.01, ex.y) : 0.5;
        this.adjustForm.ellipsoidRz = ex ? Math.max(0.01, ex.z) : 0.8;
      }
      if (spec?.kind === "polyhedron") {
        this.adjustForm.polyType = Number.isFinite(spec.polyType) ? spec.polyType : 0;
        this.adjustForm.polySize = Math.max(0.01, Number(spec.polySize) || 1);
      } else if (this.adjustForm.shapeKind === "polyhedron") {
        this.adjustForm.polyType = 0;
        this.adjustForm.polySize = 1;
      }
      if (
        spec?.kind === "cylinder" ||
        spec?.kind === "cone" ||
        spec?.kind === "frustum" ||
        spec?.kind === "prismFrustum" ||
        isPrimitiveShapeKind(this.adjustForm.shapeKind)
      ) {
        hydratePrimitiveParamsToTarget(this.adjustForm, spec, mesh);
      }
      if (this.customShapeVertexTranslateState === 2) {
        this.hydrateAdjustVertexCoordsFromTarget();
      }
    },
    hydrateAdjustVertexCoordsFromTarget() {
      if (
        this.customShapeVertexTranslateState !== 2 ||
        !this.translateVertexTarget
      ) {
        return;
      }
      const mesh = this.getMeshByName(this.translateVertexTarget.meshName);
      if (!mesh) {
        return;
      }
      const spec = mesh.metadata?.shapeSpec;
      if (!shapeHasEditableVertices(spec)) {
        return;
      }
      const localVerts = getShapeLocalVertices(spec);
      const idx = Number(this.translateVertexTarget.vertexIndex);
      if (!Number.isFinite(idx) || idx < 0 || idx >= localVerts.length) {
        return;
      }
      const v = localVerts[idx];
      this.adjustForm.vertexLocalX = v.x;
      this.adjustForm.vertexLocalY = v.y;
      this.adjustForm.vertexLocalZ = v.z;
    },
    applyAdjustVertexCoordsFromForm() {
      if (
        this.customShapeVertexTranslateState !== 2 ||
        !this.translateVertexTarget ||
        !this.scene
      ) {
        return;
      }
      const mesh = this.getMeshByName(this.translateVertexTarget.meshName);
      if (!mesh) {
        return;
      }
      const spec = mesh.metadata?.shapeSpec;
      if (!shapeHasEditableVertices(spec)) {
        return;
      }
      const localVerts = getShapeLocalVertices(spec).map((v) => v.clone());
      const idx = Number(this.translateVertexTarget.vertexIndex);
      if (!Number.isFinite(idx) || idx < 0 || idx >= localVerts.length) {
        return;
      }
      this.pushGlobalUndoBeforeMutation(
        createOperationMeta("vertex", OPERATION_TYPE_LABELS.vertex, {
          shapeName: mesh.name,
          scope: "shape"
        })
      );
      localVerts[idx].set(
        Number(this.adjustForm.vertexLocalX) || 0,
        Number(this.adjustForm.vertexLocalY) || 0,
        Number(this.adjustForm.vertexLocalZ) || 0
      );
      const rebuilt = this.applyShapeVertexEdit(mesh, localVerts);
      if (rebuilt) {
        const ctx = this.getTranslateVertexHandleContext();
        if (ctx && this.canReuseTranslateVertexHandles(ctx)) {
          this.syncTranslateVertexHandlesFromContext(ctx);
        } else {
          this.refreshShapeVertexHandleSession({ forceRebuild: true });
        }
        this.hydrateAdjustVertexCoordsFromTarget();
        this.bumpAdjustPanelRevision();
      }
    },
    clampAdjustScale(v) {
      const n = Number(v);
      if (!Number.isFinite(n)) {
        return 1;
      }
      return Math.max(0.05, n);
    },
    applyAdjustTransformFromForm() {
      if (this.selectedMeshNames.length !== 1) {
        return;
      }
      const mesh = this.getMeshByName(this.selectedMeshNames[0]);
      if (!mesh) {
        return;
      }
      this.pushGlobalUndoBeforeMutation(
        createOperationMeta("transform", OPERATION_TYPE_LABELS.transform, {
          shapeName: mesh.name,
          scope: "shape"
        })
      );
      mesh.rotationQuaternion = null;
      mesh.rotation.set(
        Number(this.adjustForm.rotX) || 0,
        Number(this.adjustForm.rotY) || 0,
        Number(this.adjustForm.rotZ) || 0
      );
      mesh.scaling.set(
        this.clampAdjustScale(this.adjustForm.scaleX),
        this.clampAdjustScale(this.adjustForm.scaleY),
        this.clampAdjustScale(this.adjustForm.scaleZ)
      );
      this.refreshShapeFillMaterialIfNeeded(mesh);
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
    },
    applyAdjustNameFromForm() {
      if (this.selectedMeshNames.length !== 1 || !this.scene) {
        return;
      }
      const oldName = this.selectedMeshNames[0];
      const mesh = this.getMeshByName(oldName);
      if (!mesh) {
        return;
      }
      const raw = typeof this.adjustForm.meshName === "string" ? this.adjustForm.meshName.trim() : "";
      const base = raw || oldName;
      let nextName = base;
      if (nextName !== oldName) {
        let idx = 1;
        while (this.getMeshByName(nextName)) {
          nextName = `${base}-${idx}`;
          idx += 1;
        }
      }
      if (nextName === oldName) {
        this.adjustForm.meshName = oldName;
        return;
      }
      this.pushGlobalUndoBeforeMutation(
        createOperationMeta("rename", OPERATION_TYPE_LABELS.rename, {
          shapeName: oldName,
          scope: "shape"
        })
      );
      this.selectedMeshNames = [nextName];
      if (this.hoveredMeshName === oldName) {
        this.hoveredMeshName = nextName;
      }
      if (this.deletePressCandidateName === oldName) {
        this.deletePressCandidateName = nextName;
      }
      this.adjustForm.meshName = nextName;
      this.syncSceneHierarchyFromMeshes();
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
    },
    applyAdjustColorFromForm() {
      if (this.selectedMeshNames.length !== 1) {
        return;
      }
      const mesh = this.getMeshByName(this.selectedMeshNames[0]);
      if (!mesh) {
        return;
      }
      if (normalizeFillType(mesh.metadata?.shapeSpec?.fillType) !== FILL_TYPE_SOLID) {
        return;
      }
      this.pushGlobalUndoBeforeMutation(
        createOperationMeta("dye", OPERATION_TYPE_LABELS.dye, {
          shapeName: mesh.name,
          scope: "shape"
        })
      );
      const hex =
        typeof this.adjustForm.color === "string" && this.adjustForm.color.startsWith("#")
          ? this.adjustForm.color
          : "#64748b";
      const meta = mesh.metadata || (mesh.metadata = {});
      if (!meta.shapeSpec) {
        meta.shapeSpec = {
          kind: this.inferAdjustShapeKind(mesh),
          color: hex,
          fillType: FILL_TYPE_SOLID,
          fillOpacity: DEFAULT_FILL_OPACITY
        };
      }
      meta.shapeSpec.color = hex;
      this.applyShapeFillFromSpec(mesh, meta.shapeSpec, {
        doubleSided: meta.shapeSpec.kind === "customMultiFaceSolid"
      });
    },
    rebuildAdjustShapeFromForm() {
      if (this.selectedMeshNames.length !== 1 || !this.scene) {
        return;
      }
      const oldName = this.selectedMeshNames[0];
      const old = this.getMeshByName(oldName);
      if (!old || !this.isShapeMesh(old)) {
        return;
      }
      this.pushGlobalUndoBeforeMutation(
        createOperationMeta("adjust", OPERATION_TYPE_LABELS.adjust, {
          shapeName: oldName,
          scope: "shape"
        })
      );
      if (!REBUILDABLE_SHAPE_KINDS.includes(kind)) {
        return;
      }
      const pos = old.position.clone();
      const rot = old.rotation.clone();
      const sc = old.scaling.clone();
      const color =
        typeof this.adjustForm.color === "string" && this.adjustForm.color.startsWith("#")
          ? this.adjustForm.color
          : this.getMeshDyeColorHex(old);
      const prevMeta = old.metadata || {};
      const prevHidden = prevMeta.userHidden;
      const prevFillSettings = readFillSettingsFromSpec(prevMeta.shapeSpec);
      old.dispose();
      const baseMeta = {};
      if (prevHidden === true || prevHidden === false) {
        baseMeta.userHidden = prevHidden;
      }
      let mesh;
      if (kind === "cube") {
        const w = Math.max(0.01, Number(this.adjustForm.boxW) || 1);
        const h = Math.max(0.01, Number(this.adjustForm.boxH) || 1);
        const d = Math.max(0.01, Number(this.adjustForm.boxD) || 1);
        mesh = MeshBuilder.CreateBox(
          oldName,
          { width: w, height: h, depth: d },
          this.scene
        );
        mesh.metadata = {
          ...baseMeta,
          shapeSpec: writeFillSettingsToSpec(
            {
              kind: "cube",
              color,
              boxW: w,
              boxH: h,
              boxD: d
            },
            prevFillSettings
          )
        };
      } else if (kind === "sphere") {
        const r = Math.max(0.01, Number(this.adjustForm.sphereRadius) || 0.5);
        mesh = MeshBuilder.CreateSphere(
          oldName,
          { diameter: r * 2, segments: 32 },
          this.scene
        );
        mesh.metadata = {
          ...baseMeta,
          shapeSpec: writeFillSettingsToSpec(
            {
              kind: "sphere",
              color,
              sphereRadius: r
            },
            prevFillSettings
          )
        };
      } else if (kind === "ellipsoid") {
        const rx = Math.max(0.01, Number(this.adjustForm.ellipsoidRx) || 0.5);
        const ry = Math.max(0.01, Number(this.adjustForm.ellipsoidRy) || 0.5);
        const rz = Math.max(0.01, Number(this.adjustForm.ellipsoidRz) || 0.8);
        mesh = MeshBuilder.CreateSphere(
          oldName,
          { diameterX: rx * 2, diameterY: ry * 2, diameterZ: rz * 2, segments: 32 },
          this.scene
        );
        mesh.metadata = {
          ...baseMeta,
          shapeSpec: writeFillSettingsToSpec(
            {
              kind: "ellipsoid",
              color,
              ellipsoidRx: rx,
              ellipsoidRy: ry,
              ellipsoidRz: rz
            },
            prevFillSettings
          )
        };
      } else if (isPrimitiveShapeKind(kind)) {
        const params = pickPrimitiveParams(this.adjustForm);
        mesh = buildPrimitiveShapeMesh(this.scene, oldName, kind, params);
        mesh.metadata = {
          ...baseMeta,
          shapeSpec: writeFillSettingsToSpec(
            {
              color,
              ...buildPrimitiveShapeSpecFields(kind, params)
            },
            prevFillSettings
          )
        };
      } else {
        const size = Math.max(0.01, Number(this.adjustForm.polySize) || 1);
        const type = Number.isFinite(this.adjustForm.polyType) ? this.adjustForm.polyType : 0;
        mesh = MeshBuilder.CreatePolyhedron(oldName, { type, size }, this.scene);
        mesh.metadata = {
          ...baseMeta,
          shapeSpec: writeFillSettingsToSpec(
            {
              kind: "polyhedron",
              color,
              polyType: type,
              polySize: size
            },
            prevFillSettings
          )
        };
      }
      if (prevHidden === true) {
        if (this.shouldShowHiddenAsGhost()) {
          mesh.isVisible = true;
          mesh.visibility = VISIBILITY_TOOL_GHOST_ALPHA;
        } else {
          mesh.isVisible = false;
          mesh.visibility = 1;
        }
      }
      mesh.position.copyFrom(pos);
      mesh.rotationQuaternion = null;
      mesh.rotation.copyFrom(rot);
      mesh.scaling.copyFrom(sc);
      this.applyShapeFillFromSpec(mesh, mesh.metadata.shapeSpec, {
        doubleSided: mesh.metadata.shapeSpec?.kind === "customMultiFaceSolid"
      });
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
      this.hydrateAdjustFormFromSelection();
    },
    disposeMirrorGizmo() {
      if (this.mirrorGizmoRoot && !this.isBabylonDisposed(this.mirrorGizmoRoot)) {
        this.mirrorGizmoRoot.dispose(false, true);
      }
      this.mirrorGizmoRoot = null;
      this.mirrorPlaneMeshes = {};
      Object.values(this.mirrorPlaneMaterials || {}).forEach((mat) => {
        this.disposeBabylonResource(mat);
      });
      this.mirrorPlaneMaterials = {};
    },
    ensureMirrorGizmo() {
      if (!this.scene) {
        return;
      }
      if (
        this.mirrorGizmoRoot &&
        !this.isBabylonDisposed(this.mirrorGizmoRoot) &&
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
      /** 三平面共顶点于局部原点（一角相接，非三平面十字交叉） */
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
    /** 镜像手柄与平移/旋转一致：渲染组 2 + 始终绘制在最前 */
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
    /** 镜像 Gizmo 锚点：选区世界 AABB 中心（与镜像枢轴一致） */
    getMirrorGizmoAnchorPosition() {
      const bounds = this.getSelectionWorldBounds();
      if (bounds?.center && this.isFiniteVector3(bounds.center)) {
        return bounds.center.clone();
      }
      const meshes = this.getSelectedMeshes();
      if (meshes.length === 1) {
        return getMeshAabbCenterWorld(meshes[0]);
      }
      return null;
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
      this.pushGlobalUndoBeforeMutation(
        createOperationMeta("mirror", OPERATION_TYPE_LABELS.mirror, {
          shapeNames: meshes.map((m) => m.name),
          scope: "shape"
        })
      );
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
    pickTopShapeMesh(pickInfo) {
      const mesh = pickInfo?.hit ? pickInfo.pickedMesh : null;
      if (!this.isShapeMesh(mesh)) {
        return null;
      }
      if (this.isShapeLocked(mesh)) {
        return null;
      }
      if (this.isMeshLogicallyHidden(mesh) && !this.canPickLogicallyHiddenShape()) {
        return null;
      }
      return mesh;
    },
    /** 默认 pick 被端点/坐标轴挡住时，用 multiPick 找最近可交互形状 */
    pickShapeMeshForPointer(pointerInfo) {
      const direct = this.pickTopShapeMesh(pointerInfo?.pickInfo);
      if (direct) {
        return direct;
      }
      if (!this.scene || !this.camera) {
        return null;
      }
      const hits = this.scene.multiPick(
        this.scene.pointerX,
        this.scene.pointerY,
        (m) => this.isShapeMesh(m),
        this.camera
      );
      if (!hits?.length) {
        return null;
      }
      const sorted = hits
        .filter((h) => h?.hit && h.pickedMesh && this.pickTopShapeMesh(h))
        .sort((a, b) => (a.distance ?? Number.POSITIVE_INFINITY) - (b.distance ?? Number.POSITIVE_INFINITY));
      return sorted[0]?.pickedMesh ?? null;
    },
    pickAddShapePlacementHit(pickInfo) {
      if (!this.scene || !this.camera) {
        return null;
      }
      const directMesh = this.pickTopShapeMesh(pickInfo);
      if (directMesh && pickInfo?.pickedPoint) {
        return pickInfo;
      }
      const hits = this.scene.multiPick(
        this.scene.pointerX,
        this.scene.pointerY,
        (mesh) => this.isShapeMesh(mesh),
        this.camera
      );
      if (!hits?.length) {
        return null;
      }
      const sorted = hits
        .filter((h) => h?.hit && h.pickedPoint && this.pickTopShapeMesh(h))
        .sort((a, b) => (a.distance ?? Number.POSITIVE_INFINITY) - (b.distance ?? Number.POSITIVE_INFINITY));
      return sorted[0] ?? null;
    },
    getAddShapePlacementSupportOffset(normal) {
      const n = normal ? normal.clone().normalize() : new Vector3(0, 1, 0);
      const f = this.shapeForm;
      if (f.kind === "cube") {
        const hx = Math.max(0.005, (Number(f.boxW) || 1) / 2);
        const hy = Math.max(0.005, (Number(f.boxH) || 1) / 2);
        const hz = Math.max(0.005, (Number(f.boxD) || 1) / 2);
        return Math.abs(n.x) * hx + Math.abs(n.y) * hy + Math.abs(n.z) * hz;
      }
      if (f.kind === "sphere") {
        return Math.max(0.005, Number(f.sphereRadius) || 0.5);
      }
      if (f.kind === "ellipsoid") {
        const rx = Math.max(0.005, Number(f.ellipsoidRx) || 0.5);
        const ry = Math.max(0.005, Number(f.ellipsoidRy) || 0.5);
        const rz = Math.max(0.005, Number(f.ellipsoidRz) || 0.8);
        return Math.sqrt((n.x * rx) ** 2 + (n.y * ry) ** 2 + (n.z * rz) ** 2);
      }
      if (isPrimitiveShapeKind(f.kind)) {
        return getPrimitivePlacementOffset(f.kind, n, f);
      }
      return Math.max(0.005, Number(f.polySize) || 1);
    },
    resolveAddShapePlacementPoint(placementHit) {
      if (!placementHit?.pickedPoint) {
        return null;
      }
      let normal = null;
      if (typeof placementHit.getNormal === "function") {
        normal = placementHit.getNormal(true);
      }
      if (!normal || normal.lengthSquared() < 1e-8) {
        normal = new Vector3(0, 1, 0);
      }
      normal = normal.normalize();
      const offset = this.getAddShapePlacementSupportOffset(normal);
      return placementHit.pickedPoint.add(normal.scale(offset));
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
    deleteSelected(operationMeta = null) {
      const targets = this.getSelectedMeshes();
      if (!targets.length) {
        return;
      }
      this.pushGlobalUndoBeforeMutation(
        operationMeta ||
          createOperationMeta("delete", OPERATION_TYPE_LABELS.delete, {
            shapeNames: targets.map((m) => m.name),
            scope: "shape"
          })
      );
      targets.forEach((mesh) => mesh.dispose());
      this.selectedMeshNames = [];
      this.hoveredMeshName = null;
      this.deletePressCandidateName = null;
      this.syncSceneHierarchyFromMeshes();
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
      this.pushGlobalUndoBeforeMutation(
        createOperationMeta("delete", OPERATION_TYPE_LABELS.delete, {
          shapeName: name,
          scope: "shape"
        })
      );
      mesh.dispose();
      this.removeSelectedMeshByName(name);
      if (this.hoveredMeshName === name) {
        this.hoveredMeshName = null;
      }
      if (this.deletePressCandidateName === name) {
        this.deletePressCandidateName = null;
      }
      this.syncSceneHierarchyFromMeshes();
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
    },
    /** 逻辑上被用户隐藏（含尚未写入 metadata 的旧数据） */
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
      this.pushGlobalUndoBeforeMutation(
        createOperationMeta("visibility", wantHidden ? "隐藏形状" : "显示形状", {
          shapeNames: meshes.map((m) => m.name),
          scope: "shape"
        })
      );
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
    resetCustomDrawSession() {
      this.customDrawSubStep = "plane";
      this.customDrawVertices = [];
      this.customDrawPendingX = 0;
      this.customDrawPendingY = 0;
      this.customDrawUndoStack = [];
      this.customDrawRedoStack = [];
      this.customDrawLeftButtonDown = false;
      this.customDrawLeftDragBeyondThreshold = false;
    },
    /** 序列化当前自定义形状状态（用于撤销/重做栈） */
    customDrawSnapshotState() {
      return {
        vertices: this.customDrawVertices.map((v) => ({
          x: v.x,
          y: v.y,
          z: v.z
        })),
        subStep: this.customDrawSubStep,
        pendingX: this.customDrawPendingX,
        pendingY: this.customDrawPendingY
      };
    },
    /** 从快照恢复状态 */
    customDrawApplySnapshot(s) {
      if (!s) {
        return;
      }
      this.customDrawVertices = (s.vertices || []).map(
        (p) => new Vector3(p.x, p.y, p.z)
      );
      this.customDrawSubStep = s.subStep === "height" ? "height" : "plane";
      this.customDrawPendingX = Number(s.pendingX) || 0;
      this.customDrawPendingY = Number(s.pendingY) || 0;
    },
    /** 变更前压入撤销栈并清空重做栈 */
    customDrawPushUndoBeforeMutation() {
      this.customDrawRedoStack = [];
      this.customDrawUndoStack.push(this.customDrawSnapshotState());
    },
    /** 撤销一步 */
    customDrawUndo() {
      if (!this.customDrawUndoStack.length) {
        return;
      }
      this.customDrawRedoStack.push(this.customDrawSnapshotState());
      const prev = this.customDrawUndoStack.pop();
      this.customDrawApplySnapshot(prev);
      this.customDrawSyncVisualsAfterHistory();
    },
    /** 重做一步 */
    customDrawRedo() {
      if (!this.customDrawRedoStack.length) {
        return;
      }
      this.customDrawUndoStack.push(this.customDrawSnapshotState());
      const next = this.customDrawRedoStack.pop();
      this.customDrawApplySnapshot(next);
      this.customDrawSyncVisualsAfterHistory();
    },
    /** 历史操作后重建竖直射线与预览 */
    customDrawSyncVisualsAfterHistory() {
      if (this.customDrawSubStep === "height") {
        this.customDrawRebuildZAxisRay(
          this.customDrawPendingX,
          this.customDrawPendingY
        );
      } else if (this.customDrawZRayMesh && !this.customDrawZRayMesh.isDisposed()) {
        this.customDrawZRayMesh.dispose();
        this.customDrawZRayMesh = null;
      }
      this.updateCustomDrawFromPointerMove();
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
      if (
        this.customDrawVertices.length > 0 ||
        this.customDrawSubStep === "height" ||
        this.customDrawUndoStack.length > 0
      ) {
        this.pushGlobalUndoBeforeMutation(
          createOperationMeta("customDraw", "清除自定义绘制", { scope: "scene" })
        );
      }
      this.disposeCustomDrawVisuals();
      this.resetCustomDrawSession();
    },
    /** 射线与世界平面 z = zPlane 的交点（用于在 z=0 上取 x、y） */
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
    /** 在 z=0 平面上将 x、y 吸附到网格，z 保持为平面高度 */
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
    /** 屏幕射线与平行于世界 Z 的直线 (x0, y0, *) 的最近点，返回该线上的世界 z 坐标 */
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
    /** z = zPlane 上的局部网格线（XY 方向） */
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
    /** 过 (x0, y0) 且平行于 Z 的参考射线及刻度（在垂直于 Z 的平面内画十字短线） */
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
    /** 过 (x0, y0) 平行于世界 Z 的刻度射线 */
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
    /** 左键按下：仅记录，锁定在松开时根据是否拖动决定 */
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
    /** 左键松开：未拖动则视为一次完整点击并锁定 (x,y) 或 z */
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
        this.customDrawPushUndoBeforeMutation();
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
      this.customDrawPushUndoBeforeMutation();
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
      this.pushGlobalUndoBeforeMutation(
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
        this.applyShapeFillFromSpec(mesh, mesh.metadata.shapeSpec, { doubleSided: true });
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
      this.syncSceneHierarchyFromMeshes();
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
    },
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
        case PointerEventTypes.POINTERUPOUTSIDE:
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
      if (this.radialAxisPickActive) {
        this.updateRadialAxisPickFromPointerMove();
        const ev = pointerInfo.event;
        if (
          this.radialAxisPickLeftButtonDown &&
          ev &&
          typeof ev.clientX === "number" &&
          typeof ev.buttons === "number" &&
          (ev.buttons & 1)
        ) {
          const dx = ev.clientX - this.radialAxisPickLeftDownClientX;
          const dy = ev.clientY - this.radialAxisPickLeftDownClientY;
          if (dx * dx + dy * dy > CUSTOM_DRAW_CLICK_DRAG_THRESHOLD_SQ) {
            this.radialAxisPickLeftDragBeyondThreshold = true;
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
      const prevHoveredMeshName = this.hoveredMeshName;
      const mesh =
        this.customShapeVertexTranslateState > 0 &&
        this.shouldShowShapeVertexHandles()
          ? this.pickShapeMeshForPointer(pointerInfo)
          : this.pickTopShapeMesh(pointerInfo.pickInfo);
      const toolSupportsHover =
        this.activeToolId === "delete" ||
        this.activeToolId === "marquee" ||
        this.activeToolId === "color" ||
        ((this.activeToolId === "translate" ||
          this.activeToolId === "rotate" ||
          this.activeToolId === "scale" ||
          this.activeToolId === "mirror") &&
          !this.hasSelection);
      this.hoveredMeshName = toolSupportsHover && mesh ? mesh.name : null;
      if (this.activeToolId === "translate") {
        const ev = pointerInfo.event;
        const leftDown = ev && typeof ev.buttons === "number" && (ev.buttons & 1);
        if (this.translateDragState && !leftDown) {
          this.stopTranslateDrag();
        } else if (
          !this.translateDragState &&
          leftDown &&
          this.translateVertexPressCandidate &&
          ev &&
          typeof ev.clientX === "number" &&
          typeof ev.clientY === "number"
        ) {
          const c = this.translateVertexPressCandidate;
          const dx = ev.clientX - c.clientX;
          const dy = ev.clientY - c.clientY;
          if (
            dx * dx + dy * dy > CUSTOM_DRAW_CLICK_DRAG_THRESHOLD_SQ &&
            this.customShapeVertexTranslateState === 2 &&
            this.translateVertexTarget?.meshName === c.meshName &&
            Number(this.translateVertexTarget?.vertexIndex) === c.vertexIndex
          ) {
            this.pushGlobalUndoBeforeMutation(
              createOperationMeta("move", OPERATION_TYPE_LABELS.move, {
                shapeName: c.meshName,
                scope: "shape"
              })
            );
            this.translateVertexPressCandidate = null;
            if (this.translateDragState) {
              this.detachCameraForDrag();
            }
          }
        }
        const interacting = !!this.translateDragState || !!leftDown;
        if (!this.translateDragState && interacting) {
          const vhit = this.pickTranslateVertexHandleAtPointer(
            this.scene.pointerX,
            this.scene.pointerY
          );
          const nextKey = vhit
            ? this.translateVertexHandleKey(vhit.meshName, vhit.vertexIndex)
            : null;
          if (nextKey !== this.hoveredTranslateVertexKey) {
            this.hoveredTranslateVertexKey = nextKey;
            this.refreshTranslateVertexHandleScales();
          }
        }
        if (this.translateDragState) {
          const axis = this.translateDragState.axis;
          if (axis !== this.hoveredTranslateAxis) {
            this.hoveredTranslateAxis = axis;
            this.refreshTranslateAxisColors();
          }
          this.applyTranslateDrag();
        } else if (interacting) {
          const axis = this.pickGizmoAxisAtPointer(
            this.scene.pointerX,
            this.scene.pointerY,
            "translate"
          );
          if (axis !== this.hoveredTranslateAxis) {
            this.hoveredTranslateAxis = axis;
            this.refreshTranslateAxisColors();
          }
        }
      }
      if (
        this.shouldShowShapeVertexHandles() &&
        this.activeToolId !== "translate" &&
        this.customShapeVertexTranslateState > 0 &&
        !this.translateDragState
      ) {
        const vhit = this.pickTranslateVertexHandleAtPointer(
          this.scene.pointerX,
          this.scene.pointerY
        );
        const nextKey = vhit
          ? this.translateVertexHandleKey(vhit.meshName, vhit.vertexIndex)
          : null;
        if (nextKey !== this.hoveredTranslateVertexKey) {
          this.hoveredTranslateVertexKey = nextKey;
          this.refreshTranslateVertexHandleScales();
        }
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
      if (prevHoveredMeshName !== this.hoveredMeshName) {
        this.refreshMeshHighlights();
      }
    },
    handlePointerDown(pointerInfo) {
      const evt = pointerInfo.event;
      const button = evt?.button;
      if (button === 1) {
        evt?.preventDefault?.();
        this.focusCameraTargetOnShapeUnderPointer(pointerInfo);
        return;
      }
      if (this.activeToolId === "custom-draw") {
        if (button === 0) {
          this.onCustomDrawLeftPointerDown(pointerInfo);
        }
        return;
      }
      if (this.radialAxisPickActive) {
        if (button === 0) {
          this.onRadialAxisPickPointerDown(pointerInfo);
        }
        return;
      }
      const mesh =
        this.customShapeVertexTranslateState > 0 &&
        this.shouldShowShapeVertexHandles()
          ? this.pickShapeMeshForPointer(pointerInfo)
          : this.pickTopShapeMesh(pointerInfo.pickInfo);
      const shiftPick = !!(evt && evt.shiftKey);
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
        const vertexHit = this.pickTranslateVertexHandleAtPointer(
          this.scene.pointerX,
          this.scene.pointerY
        );
        const singleCustom =
          this.selectedMeshNames.length === 1 &&
          vertexHit &&
          this.selectedMeshNames[0] === vertexHit.meshName;
        if (singleCustom) {
          this.selectTranslateVertexTarget(vertexHit);
          if (evt && typeof evt.clientX === "number" && typeof evt.clientY === "number") {
            this.translateVertexPressCandidate = {
              meshName: vertexHit.meshName,
              vertexIndex: Number(vertexHit.vertexIndex),
              clientX: evt.clientX,
              clientY: evt.clientY
            };
          }
          return;
        }
        let axis = null;
        if (this.customShapeVertexTranslateState === 2 && this.hasSelection) {
          axis = this.pickGizmoAxisAtPointer(
            this.scene.pointerX,
            this.scene.pointerY,
            "translate"
          );
        }
        if (!axis) {
          axis = this.pickGizmoAxisAtPointer(
            this.scene.pointerX,
            this.scene.pointerY,
            "translate"
          );
        }
        if (axis && this.hasSelection) {
          this.pushGlobalUndoBeforeMutation(
            createOperationMeta("move", OPERATION_TYPE_LABELS.move, {
              shapeNames: this.getSelectedMeshes().map((m) => m.name),
              scope: "shape"
            })
          );
          this.translateDragState = this.buildTranslateDragState(axis);
          this.hoveredTranslateAxis = axis;
          this.refreshTranslateAxisColors();
          if (this.translateDragState) {
            this.detachCameraForDrag();
          }
          this.translateVertexPressCandidate = null;
          return;
        }
        if (mesh && !axis) {
          if (this.customShapeVertexTranslateState === 2) {
            this.clearTranslateVertexTarget();
          }
          this.translateVertexPressCandidate = null;
          if (!this.hasSelection) {
            this.setSelectedMeshes([mesh], { additive: shiftPick });
          } else if (shiftPick) {
            this.setSelectedMeshes([mesh], { additive: true });
          } else if (
            this.selectedMeshNames.length === 1 &&
            mesh.name !== this.selectedMeshNames[0]
          ) {
            this.setSelectedMeshes([mesh], { additive: false });
          }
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
          this.pushGlobalUndoBeforeMutation(
            createOperationMeta("rotate", OPERATION_TYPE_LABELS.rotate, {
              shapeNames: this.getSelectedMeshes().map((m) => m.name),
              scope: "shape"
            })
          );
          this.rotateDragState = {
            axis,
            pivot: this.getRotateGizmoAnchorPosition() ?? Vector3.Zero(),
            targets: this.getSelectedMeshes().map((mesh) => ({ mesh })),
            accumAngle: 0,
            appliedSnappedAngle: 0
          };
          this.hoveredRotateAxis = axis;
          this.refreshRotateAxisColors();
          if (this.camera) {
            this.detachCameraForDrag();
          }
          return;
        }
        if (mesh && !axis) {
          if (!this.hasSelection) {
            this.setSelectedMeshes([mesh], { additive: shiftPick });
          } else if (shiftPick) {
            this.setSelectedMeshes([mesh], { additive: true });
          }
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
          this.pushGlobalUndoBeforeMutation(
            createOperationMeta("scale", OPERATION_TYPE_LABELS.scale, {
              shapeNames: this.getSelectedMeshes().map((m) => m.name),
              scope: "shape"
            })
          );
          const pivotWorld =
            this.getRotateGizmoAnchorPosition()?.clone() ??
            Vector3.Zero();
          this.scaleDragState = {
            axis,
            pivotWorld,
            targets: this.getSelectedMeshes().map((mesh) => {
              mesh.computeWorldMatrix(true);
              return {
                mesh,
                worldMatrixAtStart: mesh.getWorldMatrix(true).clone(),
                cum: { x: 1, y: 1, z: 1 },
                rawCum: { x: 1, y: 1, z: 1 }
              };
            })
          };
          this.hoveredScaleAxis = axis;
          this.refreshScaleAxisColors();
          if (this.camera) {
            this.detachCameraForDrag();
          }
          return;
        }
        if (mesh && !axis) {
          if (!this.hasSelection) {
            this.setSelectedMeshes([mesh], { additive: shiftPick });
          } else if (shiftPick) {
            this.setSelectedMeshes([mesh], { additive: true });
          }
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
        if (mesh && !plane) {
          if (!this.hasSelection) {
            this.setSelectedMeshes([mesh], { additive: shiftPick });
          } else if (shiftPick) {
            this.setSelectedMeshes([mesh], { additive: true });
          }
        }
        return;
      }
      if (this.activeToolId === "lighting") {
        if (button !== 0) {
          return;
        }
        const axis = this.pickLightAxisAtPointer(this.scene.pointerX, this.scene.pointerY);
        if (axis) {
          this.pushGlobalUndoBeforeMutation(
            createOperationMeta("light", OPERATION_TYPE_LABELS.light, { scope: "scene" })
          );
          this.lightDragState = { axis };
          this.hoveredLightAxis = axis;
          this.refreshLightAxisColors();
          if (this.camera) {
            this.detachCameraForDrag();
          }
        }
        return;
      }
      if (this.activeToolId === "color") {
        if (button !== 0) {
          return;
        }
        if (mesh) {
          this.setSelectedMeshes([mesh], { additive: false });
        } else {
          this.clearSelection();
        }
        return;
      }
      if (this.activeToolId !== "marquee") {
        return;
      }
      if (button === 0) {
        if (this.customShapeVertexTranslateState > 0) {
          const vertexHit = this.pickTranslateVertexHandleAtPointer(
            this.scene.pointerX,
            this.scene.pointerY
          );
          const singleCustomVertex =
            this.selectedMeshNames.length === 1 &&
            vertexHit &&
            this.selectedMeshNames[0] === vertexHit.meshName;
          if (singleCustomVertex) {
            this.selectTranslateVertexTarget(vertexHit);
            return;
          }
        }
        this.isDragSelecting = true;
        this.dragStart = { x: this.scene.pointerX, y: this.scene.pointerY };
        this.dragCurrent = { ...this.dragStart };
        this.detachCameraForDrag();
      }
    },
    handlePointerUp(pointerInfo) {
      const evt = pointerInfo.event;
      const button = evt?.button;
      if (this.translateDragState || this.translateVertexPressCandidate) {
        this.stopTranslateDrag();
      }
      if (this.activeToolId === "custom-draw") {
        if (button === 0) {
          this.onCustomDrawLeftPointerUp(pointerInfo);
        }
        return;
      }
      if (this.radialAxisPickActive) {
        if (button === 0) {
          this.onRadialAxisPickPointerUp(pointerInfo);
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
        if (!this.isAnyTransformDragging()) {
          this.ensureCameraControl();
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
      if (button === 0 && this.isDragSelecting) {
        const multiPick = this.isMarqueeMultiSelectActive(evt);
        const movedX = Math.abs(this.dragCurrent.x - this.dragStart.x);
        const movedY = Math.abs(this.dragCurrent.y - this.dragStart.y);
        const moved = movedX > 4 || movedY > 4;
        if (!moved) {
          this.handleMarqueeClick(mesh, evt);
        } else {
          this.selectMeshesInMarqueeRect(multiPick);
        }
        this.stopDragSelection();
      }
    },
    handleMarqueeClick(mesh, evt) {
      const multiPick = this.isMarqueeMultiSelectActive(evt);
      if (!mesh) {
        if (!multiPick) {
          this.clearSelection();
        }
        return;
      }
      this.setSelectedMeshes([mesh], { additive: multiPick });
    },
    stopDragSelection() {
      if (this.isDragSelecting) {
        this.isDragSelecting = false;
      }
      this.ensureCameraControl();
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
    selectMeshesInMarqueeRect(multiPick = false) {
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
      this.setSelectedMeshes(picked, { additive: multiPick });
    },
    stub(name) {
      window.alert(`${name}（测试阶段，尚未对接）`);
    },
    exitApp() {
      clearSession();
      this.currentUser = null;
      this.$router.push("/");
    },
    onResize() {
      if (this.engine) {
        this.engine.resize();
      }
      this.updateActiveGizmoTransform();
    },
    ...playgroundToastMethods,
    ...playgroundSceneFeaturesMethods
  }
};
</script>

<style scoped>
.playground-root {
  position: relative;
  width: 100%;
  height: 100vh;
  min-height: 100vh;
  overflow: hidden;
  background: #e8eefc;
}

.canvas-layer {
  position: absolute;
  inset: 0;
  z-index: 0;
}

/* 工具栏与工具细节等样式见 frontend/src/styles/playground-tool-ui.css（由子组件 @import） */

.render-canvas {
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
}

.render-canvas.placement-mode-canvas {
  cursor: crosshair;
}

.render-canvas.custom-draw-canvas {
  cursor: crosshair;
}

.render-canvas.delete-cursor {
  cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Cpath d='M8 8h8l-1 11H9L8 8z' fill='%23ef4444'/%3E%3Cpath d='M10 8V6h4v2' fill='%23991b1b'/%3E%3Cpath d='M6 8h12' stroke='%23ffffff' stroke-width='1.3'/%3E%3C/svg%3E")
      5 3,
    auto;
}

.marquee-rect {
  position: absolute;
  z-index: 12;
  border: 1px solid rgba(59, 130, 246, 0.95);
  background: rgba(59, 130, 246, 0.25);
  pointer-events: none;
}

.settings-dock {
  position: absolute;
  top: 20%;
  right: 0;
  bottom: auto;
  width: 0;
  height: 0;
  overflow: visible;
  z-index: 11;
  pointer-events: none;
}

.settings-tab {
  position: absolute;
  right: 0;
  top: 0;
  box-sizing: border-box;
  width: 15px;
  height: 50px;
  padding: 0;
  margin: 0;
  border: none;
  border-radius: 2px 0 0 2px;
  overflow: hidden;
  isolation: isolate;
  background-color: #1e293b;
  background-image: linear-gradient(
      120deg,
      transparent 0%,
      rgba(56, 189, 248, 0.14) 48%,
      rgba(148, 163, 184, 0.12) 58%,
      transparent 78%
    ),
    linear-gradient(#1e293b, #1e293b);
  background-size: 240% 240%, 100% 100%;
  background-position: 100% 50%, center;
  background-repeat: no-repeat;
  color: #e2e8f0;
  cursor: pointer;
  font-size: 8px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  transition:
    color 0.28s ease,
    background-position 0.52s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.28s ease;
}

.settings-tab:hover {
  color: #f8fafc;
  background-position: 0% 50%, center;
  box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.18);
}

.settings-panel {
  position: absolute;
  right: 0;
  top: 0;
  box-sizing: border-box;
  width: 200px;
  height: 500px;
  background: #0f172a;
  color: #e2e8f0;
  font-size: 16px;
  line-height: 1.25;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-right: none;
  border-radius: 6px 0 0 6px;
  display: flex;
  flex-direction: column;
  padding: 8px 8px 10px;
  box-shadow: -4px 0 12px rgba(15, 23, 42, 0.2);
  pointer-events: auto;
}

.settings-slide-enter-active,
.settings-slide-leave-active {
  transition:
    transform 0.34s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.28s ease;
}

.settings-slide-enter-from,
.settings-slide-leave-to {
  transform: translateX(18px);
  opacity: 0;
}

.settings-submenu-expand-enter-active,
.settings-submenu-expand-leave-active {
  transition:
    max-height 0.32s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    margin 0.32s cubic-bezier(0.22, 1, 0.36, 1),
    padding 0.32s cubic-bezier(0.22, 1, 0.36, 1);
  overflow: hidden;
}

.settings-submenu-expand-enter-from,
.settings-submenu-expand-leave-to {
  max-height: 0;
  opacity: 0;
  margin-top: 0;
  padding-top: 0;
  padding-bottom: 0;
}

.settings-submenu-expand-enter-to,
.settings-submenu-expand-leave-from {
  max-height: 220px;
  opacity: 1;
  margin-top: 0;
}

.settings-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.25);
}

.settings-user {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

.settings-nickname {
  font-size: 20px;
  line-height: 1.25;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.admin-badge {
  padding: 2px 8px;
  background-color: #f1c40f;
  color: #ffffff;
  border-radius: 6px;
  font-size: 13px;
  line-height: 1.25;
  flex-shrink: 0;
}

.settings-collapse {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  padding: 0;
  border: none;
  border-radius: 6px;
  overflow: hidden;
  isolation: isolate;
  background-color: #1e293b;
  background-image: linear-gradient(
      125deg,
      transparent 0%,
      rgba(56, 189, 248, 0.16) 45%,
      rgba(148, 163, 184, 0.14) 56%,
      transparent 82%
    ),
    linear-gradient(#1e293b, #1e293b);
  background-size: 260% 260%, 100% 100%;
  background-position: 100% 50%, center;
  background-repeat: no-repeat;
  color: #e2e8f0;
  cursor: pointer;
  font-size: 20px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    color 0.28s ease,
    background-position 0.52s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.28s ease;
}

.settings-collapse:hover {
  color: #f8fafc;
  background-position: 0% 50%, center;
  box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.2);
}

.settings-nav {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
  min-height: 0;
  overflow: auto;
  font-size: 20px;
  scrollbar-width: thin;
}

.settings-item {
  text-align: left;
  padding: 10px 8px;
  min-height: 44px;
  font-size: 20px;
  line-height: 1.25;
  border: none;
  border-radius: 6px;
  position: relative;
  overflow: hidden;
  isolation: isolate;
  background-color: #1e293b;
  background-image: linear-gradient(
      125deg,
      transparent 0%,
      rgba(56, 189, 248, 0.14) 44%,
      rgba(148, 163, 184, 0.16) 54%,
      transparent 80%
    ),
    linear-gradient(#1e293b, #1e293b);
  background-size: 260% 260%, 100% 100%;
  background-position: 100% 50%, center;
  background-repeat: no-repeat;
  color: #e2e8f0;
  cursor: pointer;
  box-sizing: border-box;
  transition:
    color 0.28s ease,
    background-position 0.52s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.28s ease;
}

.settings-item:hover {
  color: #f8fafc;
  background-position: 0% 50%, center;
  box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.15);
}

.settings-submenu {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.settings-submenu-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.settings-submenu-caret {
  flex-shrink: 0;
  font-size: 14px;
  opacity: 0.85;
}

.settings-submenu-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 2px 0 4px 4px;
  overflow: hidden;
}

.settings-subitem {
  text-align: left;
  padding: 8px 8px 8px 12px;
  min-height: 40px;
  font-size: 17px;
  line-height: 1.25;
  border: none;
  border-radius: 6px;
  position: relative;
  overflow: hidden;
  isolation: isolate;
  background-color: #0f172a;
  background-image: linear-gradient(
      125deg,
      transparent 0%,
      rgba(56, 189, 248, 0.12) 42%,
      rgba(148, 163, 184, 0.14) 52%,
      transparent 78%
    ),
    linear-gradient(#0f172a, #0f172a);
  background-size: 260% 260%, 100% 100%;
  background-position: 100% 50%, center;
  background-repeat: no-repeat;
  color: #cbd5e1;
  cursor: pointer;
  box-sizing: border-box;
  transition:
    color 0.28s ease,
    background-position 0.5s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.28s ease;
}

.settings-subitem:hover {
  color: #e2e8f0;
  background-position: 0% 50%, center;
  box-shadow: inset 0 0 0 1px rgba(148, 163, 184, 0.22);
}

.settings-subitem-toggle.is-on {
  color: #7dd3fc;
  box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.35);
  background-image: linear-gradient(
      125deg,
      rgba(56, 189, 248, 0.06) 0%,
      rgba(56, 189, 248, 0.14) 50%,
      rgba(125, 211, 252, 0.08) 100%
    ),
    linear-gradient(#0f172a, #0f172a);
  background-size: 100% 100%, 100% 100%;
  background-position: center, center;
}

.settings-subitem-toggle.is-on:hover {
  box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.48);
}

.project-file-input-hidden {
  position: absolute;
  width: 0;
  height: 0;
  opacity: 0;
  pointer-events: none;
}

.export-image-dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(15, 23, 42, 0.72);
  backdrop-filter: blur(2px);
}

.export-image-dialog {
  width: min(360px, calc(100vw - 32px));
  padding: 20px 22px 18px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #0f172a;
  color: #e2e8f0;
  box-shadow:
    -4px 0 12px rgba(15, 23, 42, 0.35),
    0 18px 48px rgba(0, 0, 0, 0.4);
}

.export-image-dialog-title {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 600;
  color: #e2e8f0;
}

.export-image-dialog-desc {
  margin: 0 0 16px;
  font-size: 13px;
  line-height: 1.5;
  color: #94a3b8;
}

.export-image-dialog-label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 18px;
  font-size: 13px;
  color: #cbd5e1;
}

.export-image-dialog-select {
  padding: 8px 10px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  font-size: 14px;
  color: #e2e8f0;
  background: #1e293b;
}

.export-image-dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.export-image-btn {
  min-width: 72px;
  padding: 8px 14px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  background: #1e293b;
  color: #e2e8f0;
  font-size: 14px;
  cursor: pointer;
  transition:
    color 0.2s ease,
    box-shadow 0.2s ease,
    background 0.2s ease;
}

.export-image-btn:hover {
  color: #f8fafc;
  box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.2);
}

.export-image-btn-primary {
  border-color: transparent;
  background: #38bdf8;
  color: #0f172a;
}

.export-image-btn-primary:hover {
  background: #7dd3fc;
  color: #0f172a;
  box-shadow: none;
}

.export-image-btn-primary:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.save-destination-options {
  display: flex;
  gap: 18px;
  margin-bottom: 14px;
}

.save-destination-option {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #cbd5e1;
  cursor: pointer;
}

.save-destination-option input {
  width: 16px;
  height: 16px;
  margin: 0;
  accent-color: #38bdf8;
  cursor: pointer;
}

.settings-item-danger {
  color: #f87171;
}

.settings-item-danger:hover {
  color: #fca5a5;
}

.export-image-btn-danger {
  border-color: rgba(248, 113, 113, 0.45);
  background: rgba(127, 29, 29, 0.55);
  color: #fecaca;
}

.export-image-btn-danger:hover {
  background: rgba(153, 27, 27, 0.75);
  border-color: rgba(248, 113, 113, 0.65);
  color: #fff;
  box-shadow: inset 0 0 0 1px rgba(248, 113, 113, 0.25);
}

.export-image-dialog-text {
  padding: 8px 10px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  font-size: 14px;
  color: #e2e8f0;
  background: #1e293b;
}

.export-image-dialog-text::placeholder {
  color: #64748b;
}

.save-destination-cloud-hint {
  margin: 0 0 16px;
  font-size: 13px;
  color: #94a3b8;
}

.cloud-open-dialog {
  width: min(420px, calc(100vw - 32px));
}

.cloud-open-list {
  list-style: none;
  margin: 0 0 16px;
  padding: 0;
  max-height: 240px;
  overflow: auto;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
}

.cloud-open-item {
  display: block;
  width: 100%;
  padding: 10px 12px;
  border: none;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: #1e293b;
  text-align: left;
  font-size: 14px;
  color: #cbd5e1;
  cursor: pointer;
  transition:
    color 0.2s ease,
    background 0.2s ease;
}

.cloud-open-item:last-child {
  border-bottom: none;
}

.cloud-open-item.is-selected,
.cloud-open-item:hover {
  background: rgba(56, 189, 248, 0.12);
  color: #7dd3fc;
}

.cloud-open-loading,
.cloud-open-empty {
  margin: 0 0 16px;
  font-size: 13px;
  color: #94a3b8;
}
</style>

<!-- 侧栏/菜单栏样式全局引入，子组件共享 -->
<style>
@import "../styles/playground-side-dock.css";
@import "../styles/playground-menu-bar.css";
@import "../styles/playground-tool-ui.css";
@import "../styles/playground-toast.css";
</style>


