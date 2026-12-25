<!--
  路径: frontend/src/components/playground/PlaygroundToolDetails.vue
  用途: Playground 顶部工具细节面板容器（按 activeToolId 切换子面板）
-->
<template>
  <transition name="tool-details-slide">
    <div
      v-if="hasActiveToolDetails && !collapsed"
      class="tool-details"
      :class="{
        'tool-details--add-shape': activeToolId === 'add-shape',
        'tool-details--custom-draw': activeToolId === 'custom-draw',
        'tool-details--translate': activeToolId === 'translate',
        'tool-details--rotate': activeToolId === 'rotate',
        'tool-details--scale': activeToolId === 'scale',
        'tool-details--array-align': activeToolId === 'array-align'
      }"
      aria-label="工具细节"
    >
      <div class="tool-details-header">
        <span class="tool-details-header-title">{{ activeToolDetailsTitle }}</span>
        <button
          type="button"
          class="tool-details-collapse-toggle"
          title="收起工具细节"
          aria-expanded="true"
          aria-controls="tool-details-panel-body"
          @click="$emit('update:collapsed', true)"
        >
          ▲
        </button>
      </div>
      <div id="tool-details-panel-body" class="tool-details-body">
        <div class="tool-details-transition-wrap">
          <transition name="tool-details-content-fade">
            <div :key="activeToolId" class="tool-details-content">
                <ToolDetailsColor
                  v-if="activeToolId === 'color'"
                  :has-selection="hasSelection"
                  :fill-type="dyeFillType"
                  :fill-opacity="dyeFillOpacity"
                  :fill-angle="dyeFillAngle"
                  :dye-color="dyeToolColor"
                  :dye-color-hex-display="dyeToolColorHexDisplay"
                  :gradient="dyeGradient"
                  :gradient-stop-index="dyeGradientStopIndex"
                  :texture-id="dyeTextureId"
                  :image-preview-url="dyeImageUrl"
                  @update:fill-type="$emit('update:dyeFillType', $event)"
                  @update:fill-opacity="$emit('update:dyeFillOpacity', $event)"
                  @update:fill-angle="$emit('update:dyeFillAngle', $event)"
                  @update:gradient="$emit('update:dyeGradient', $event)"
                  @update:gradient-stop-index="$emit('update:dyeGradientStopIndex', $event)"
                  @update:texture-id="$emit('update:dyeTextureId', $event)"
                  @dye-input="$emit('dye-input', $event)"
                  @texture-upload="$emit('dye-texture-upload', $event)"
                  @image-upload="$emit('dye-image-upload', $event)"
                />
                <ToolDetailsBoolean
                  v-else-if="activeToolId === 'boolean'"
                  :op-mode="booleanOpMode"
                  :destructive="booleanDestructive"
                  :can-apply="selectedMeshCount >= 2"
                  @update:op-mode="$emit('update:booleanOpMode', $event)"
                  @update:destructive="$emit('update:booleanDestructive', $event)"
                  @apply="$emit('apply-boolean')"
                />
                <ToolDetailsArrayAlign
                  v-else-if="activeToolId === 'array-align'"
                  :linear-count="arrayLinearCount"
                  :linear-spacing="arrayLinearSpacing"
                  :linear-axis="arrayLinearAxis"
                  :radial-count="arrayRadialCount"
                  :radial-angle="arrayRadialAngle"
                  :radial-axis="arrayRadialAxis"
                  :radial-axis-pick-active="radialAxisPickActive"
                  :radial-axis-pick-phase-hint="radialAxisPickPhaseHint"
                  :align-mode="alignMode"
                  :distribute-axis="distributeAxis"
                  :align-modes="alignModes"
                  @update:linear-count="$emit('update:arrayLinearCount', $event)"
                  @update:linear-spacing="$emit('update:arrayLinearSpacing', $event)"
                  @update:linear-axis="$emit('update:arrayLinearAxis', $event)"
                  @update:radial-count="$emit('update:arrayRadialCount', $event)"
                  @update:radial-angle="$emit('update:arrayRadialAngle', $event)"
                  @update:radial-axis="$emit('update:arrayRadialAxis', $event)"
                  @update:align-mode="$emit('update:alignMode', $event)"
                  @update:distribute-axis="$emit('update:distributeAxis', $event)"
                  @apply-linear="$emit('apply-linear-array')"
                  @apply-radial="$emit('apply-radial-array')"
                  @apply-align="$emit('apply-align')"
                  @apply-distribute="$emit('apply-distribute')"
                />
                <ToolDetailsAddShape
                  v-else-if="activeToolId === 'add-shape'"
                  :shape-form="shapeForm"
                  :shape-placement-mode="shapePlacementMode"
                  :add-shape-placement-phase-hint="addShapePlacementPhaseHint"
                  :add-shape-color-hex-display="addShapeColorHexDisplay"
                  :polyhedron-options="polyhedronOptions"
                  @update:shape-placement-mode="$emit('update:shapePlacementMode', $event)"
                  @confirm-shape="$emit('confirm-shape')"
                />
                <ToolDetailsCustomDraw
                  v-else-if="activeToolId === 'custom-draw'"
                  :custom-draw-vertices-count="customDrawVerticesCount"
                  :custom-draw-phase-hint="customDrawPhaseHint"
                  @clear-custom-draw="$emit('clear-custom-draw')"
                />
                <ToolDetailsNumericStep
                  v-else-if="activeToolId === 'translate'"
                  :model-value="translateMoveStep"
                  field-label="平移步长"
                  unit="length"
                  hint="沿坐标轴拖动时，位移按该步长对齐。"
                  :min="0.01"
                  @update:model-value="$emit('update:translateMoveStep', $event)"
                />
                <ToolDetailsNumericStep
                  v-else-if="activeToolId === 'rotate'"
                  :model-value="rotateAngleStepDeg"
                  field-label="角度步长"
                  unit="angle"
                  hint="拖动旋转环时，累计转角按该角度取整。"
                  :min="0.1"
                  @update:model-value="$emit('update:rotateAngleStepDeg', $event)"
                />
                <ToolDetailsNumericStep
                  v-else-if="activeToolId === 'scale'"
                  :model-value="scaleMultiplierStep"
                  field-label="缩放倍率步长"
                  unit="scale"
                  hint="拖动缩放柄时，相对拖拽起点的倍率按该步长取整（如 0.1 则倍率为 1.0、1.1、1.2…）。"
                  :min="0.01"
                  @update:model-value="$emit('update:scaleMultiplierStep', $event)"
                />
              </div>
            </transition>
          </div>
        </div>
    </div>
  </transition>
</template>

<script>
import ToolDetailsColor from "./panels/ToolDetailsColor.vue";
import ToolDetailsAddShape from "./panels/ToolDetailsAddShape.vue";
import ToolDetailsCustomDraw from "./panels/ToolDetailsCustomDraw.vue";
import ToolDetailsNumericStep from "./panels/ToolDetailsNumericStep.vue";
import ToolDetailsBoolean from "./panels/ToolDetailsBoolean.vue";
import ToolDetailsArrayAlign from "./panels/ToolDetailsArrayAlign.vue";

/**
 * @see frontend/src/components/playground/PlaygroundToolDetails.vue
 */
export default {
  name: "PlaygroundToolDetails",
  components: {
    ToolDetailsColor,
    ToolDetailsAddShape,
    ToolDetailsCustomDraw,
    ToolDetailsNumericStep,
    ToolDetailsBoolean,
    ToolDetailsArrayAlign
  },
  props: {
    activeToolId: { type: String, default: null },
    collapsed: { type: Boolean, default: false },
    hasActiveToolDetails: { type: Boolean, required: true },
    activeToolDetailsTitle: { type: String, required: true },
    hasSelection: { type: Boolean, required: true },
    selectedMeshCount: { type: Number, required: true },
    polyhedronOptions: { type: Array, required: true },
    dyeToolColor: { type: String, required: true },
    dyeToolColorHexDisplay: { type: String, required: true },
    dyeFillType: { type: String, default: "solid" },
    dyeFillOpacity: { type: Number, default: 0 },
    dyeFillAngle: { type: Number, default: 0 },
    dyeGradient: { type: Object, required: true },
    dyeGradientStopIndex: { type: Number, default: 0 },
    dyeTextureId: { type: String, default: "wood" },
    dyeImageUrl: { type: String, default: "" },
    shapeForm: { type: Object, required: true },
    shapePlacementMode: { type: Boolean, required: true },
    addShapePlacementPhaseHint: { type: String, default: "" },
    addShapeColorHexDisplay: { type: String, default: "" },
    customDrawVerticesCount: { type: Number, default: 0 },
    customDrawPhaseHint: { type: String, default: "" },
    translateMoveStep: { type: Number, default: 0.5 },
    rotateAngleStepDeg: { type: Number, default: 45 },
    scaleMultiplierStep: { type: Number, default: 0.1 },
    booleanOpMode: { type: String, default: "union" },
    booleanDestructive: { type: Boolean, default: true },
    arrayLinearCount: { type: Number, default: 3 },
    arrayLinearSpacing: { type: Number, default: 2 },
    arrayLinearAxis: { type: String, default: "x" },
    arrayRadialCount: { type: Number, default: 6 },
    arrayRadialAngle: { type: Number, default: 360 },
    arrayRadialAxis: { type: String, default: "y" },
    radialAxisPickActive: { type: Boolean, default: false },
    radialAxisPickPhaseHint: { type: String, default: "" },
    alignMode: { type: String, default: "center-x" },
    distributeAxis: { type: String, default: "x" },
    alignModes: { type: Array, default: () => [] }
  },
  emits: [
    "update:collapsed",
    "update:shapePlacementMode",
    "dye-input",
    "update:dyeFillType",
    "update:dyeFillOpacity",
    "update:dyeFillAngle",
    "update:dyeGradient",
    "update:dyeGradientStopIndex",
    "update:dyeTextureId",
    "dye-texture-upload",
    "dye-image-upload",
    "confirm-shape",
    "clear-custom-draw",
    "update:translateMoveStep",
    "update:rotateAngleStepDeg",
    "update:scaleMultiplierStep",
    "update:booleanOpMode",
    "update:booleanDestructive",
    "apply-boolean",
    "update:arrayLinearCount",
    "update:arrayLinearSpacing",
    "update:arrayLinearAxis",
    "update:arrayRadialCount",
    "update:arrayRadialAngle",
    "update:arrayRadialAxis",
    "update:alignMode",
    "update:distributeAxis",
    "apply-linear-array",
    "apply-radial-array",
    "apply-align",
    "apply-distribute"
  ]
};
</script>

<style scoped>
@import "../../styles/playground-tool-ui.css";
</style>
