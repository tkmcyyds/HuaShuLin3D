<!--
  路径: frontend/src/components/playground/panels/ToolDetailsArrayAlign.vue
  用途: 排列工具面板（线性/环形阵列与对齐）
-->
<template>
  <div class="tool-details-array-align">
    <div class="array-align-tabs">
      <div
        class="array-align-indicator"
        :class="`array-align-indicator--${activeTab}`"
      ></div>
      <button
        v-for="item in tabItems"
        :key="item.id"
        type="button"
        class="array-align-tab"
        :class="{ 'is-active': activeTab === item.id }"
        @click="activeTab = item.id"
      >
        {{ item.label }}
      </button>
    </div>

    <Transition name="array-align-switch" mode="out-in">
      <div :key="activeTab" class="array-align-pane">
        <template v-if="activeTab === 'linear'">
          <div class="adjust-row adjust-row--triple">
            <AshNumField
              :model-value="linearCount"
              prefix="数量"
              unit="个"
              :step="1"
              :min="2"
              input-class="adjust-input"
              @update:model-value="$emit('update:linearCount', $event)"
            />
            <AshNumField
              :model-value="linearSpacing"
              prefix="间距"
              unit="length"
              input-class="adjust-input"
              :step="0.5"
              :min="0.1"
              @update:model-value="$emit('update:linearSpacing', $event)"
            />
            <AshSelect
              :model-value="linearAxis"
              :options="axisOptions"
              @update:model-value="$emit('update:linearAxis', $event)"
            />
          </div>
          <button type="button" class="properties-apply-btn" @click="$emit('apply-linear')">
            应用线性阵列
          </button>
        </template>

        <template v-else-if="activeTab === 'radial'">
          <div class="adjust-row adjust-row--triple">
            <AshNumField
              :model-value="radialCount"
              prefix="份数"
              unit="个"
              :step="1"
              :min="2"
              input-class="adjust-input"
              @update:model-value="$emit('update:radialCount', $event)"
            />
            <AshNumField
              :model-value="radialAngle"
              prefix="角度"
              unit="angle"
              :step="15"
              :min="1"
              input-class="adjust-input"
              @update:model-value="$emit('update:radialAngle', $event)"
            />
            <AshSelect
              :model-value="radialAxis"
              :options="radialAxisOptions"
              @update:model-value="$emit('update:radialAxis', $event)"
            />
          </div>
          <p v-if="radialAxisPickPhaseHint" class="tool-hint">{{ radialAxisPickPhaseHint }}</p>
          <p v-else class="tool-hint">
            份数为最终形状总数，均匀分布在指定角度范围内；完成后移除原形状。绕世界轴时形状需偏离该轴线才有可见间距。
            选择「自定义」后点击应用，在视图中拾取旋转轴两个端点（与自定义形状端点相同操作）。
          </p>
          <button type="button" class="properties-apply-btn" @click="$emit('apply-radial')">
            {{ radialApplyButtonLabel }}
          </button>
        </template>

        <template v-else-if="activeTab === 'align'">
          <div class="array-align-dual">
            <div class="array-align-dual-col">
              <p class="array-align-col-title">对齐</p>
              <AshSelect
                :model-value="alignMode"
                :options="alignModeOptions"
                @update:model-value="$emit('update:alignMode', $event)"
              />
              <button
                type="button"
                class="properties-apply-btn"
                title="正负方向以最后选中形状为基准"
                @click="$emit('apply-align')"
              >
                对齐选中
              </button>
            </div>
            <div class="array-align-dual-col">
              <p class="array-align-col-title">等距</p>
              <AshSelect
                :model-value="distributeAxis"
                :options="distributeAxisOptions"
                @update:model-value="$emit('update:distributeAxis', $event)"
              />
              <button type="button" class="properties-apply-btn" @click="$emit('apply-distribute')">
                等距分布
              </button>
            </div>
          </div>
          <p class="tool-hint">正负方向对齐以最后选中的形状为基准；中心对齐取各形状中心平均值。等距分布需至少选中三个形状。</p>
        </template>
      </div>
    </Transition>
  </div>
</template>

<script>
import AshNumField from "../AshNumField.vue";
import AshSelect from "../AshSelect.vue";

const AXIS_OPTIONS = [
  { value: "x", label: "X 轴" },
  { value: "y", label: "Y 轴" },
  { value: "z", label: "Z 轴" }
];

const TAB_ITEMS = [
  { id: "linear", label: "线性" },
  { id: "radial", label: "环形" },
  { id: "align", label: "对齐" }
];

export default {
  name: "ToolDetailsArrayAlign",
  components: { AshNumField, AshSelect },
  props: {
    linearCount: { type: Number, default: 3 },
    linearSpacing: { type: Number, default: 2 },
    linearAxis: { type: String, default: "x" },
    radialCount: { type: Number, default: 6 },
    radialAngle: { type: Number, default: 360 },
    radialAxis: { type: String, default: "y" },
    radialAxisPickActive: { type: Boolean, default: false },
    radialAxisPickPhaseHint: { type: String, default: "" },
    alignMode: { type: String, default: "center-x" },
    distributeAxis: { type: String, default: "x" },
    alignModes: { type: Array, default: () => [] }
  },
  emits: [
    "update:linearCount",
    "update:linearSpacing",
    "update:linearAxis",
    "update:radialCount",
    "update:radialAngle",
    "update:radialAxis",
    "update:alignMode",
    "update:distributeAxis",
    "apply-linear",
    "apply-radial",
    "apply-align",
    "apply-distribute"
  ],
  data() {
    return {
      activeTab: "linear"
    };
  },
  watch: {
    radialAxisPickActive(active) {
      if (active) {
        this.activeTab = "radial";
      }
    }
  },
  computed: {
    tabItems() {
      return TAB_ITEMS;
    },
    axisOptions() {
      return AXIS_OPTIONS;
    },
    radialAxisOptions() {
      return [
        { value: "x", label: "绕 X" },
        { value: "y", label: "绕 Y" },
        { value: "z", label: "绕 Z" },
        { value: "custom", label: "自定义" }
      ];
    },
    radialApplyButtonLabel() {
      if (this.radialAxis === "custom") {
        return this.radialAxisPickActive ? "拾取旋转轴中…" : "拾取旋转轴并应用";
      }
      return "应用环形阵列";
    },
    alignModeOptions() {
      return (this.alignModes || []).map((m) => ({
        value: m.id,
        label: m.label
      }));
    },
    distributeAxisOptions() {
      return [
        { value: "x", label: "沿 X 轴" },
        { value: "y", label: "沿 Y 轴" },
        { value: "z", label: "沿 Z 轴" }
      ];
    }
  }
};
</script>
