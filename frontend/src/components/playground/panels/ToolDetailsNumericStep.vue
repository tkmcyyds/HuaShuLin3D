<!--
  路径: frontend/src/components/playground/panels/ToolDetailsNumericStep.vue
  用途: 平移/旋转/缩放工具的可调步长（数字输入）
-->
<template>
  <div class="tool-details-step-field">
    <label class="tool-step-label">
      <span>{{ fieldLabel }}</span>
      <AshNumField
        :model-value="modelValue"
        :unit="unit"
        input-class="ash-num tool-step-num-input"
        step="any"
        :min="min"
        @update:model-value="$emit('update:modelValue', $event)"
      />
    </label>
    <p v-if="hint" class="tool-hint">{{ hint }}</p>
  </div>
</template>

<script>
import AshNumField from "../AshNumField.vue";

export default {
  name: "ToolDetailsNumericStep",
  components: { AshNumField },
  props: {
    modelValue: { type: Number, required: true },
    fieldLabel: { type: String, required: true },
    hint: { type: String, default: "" },
    min: { type: Number, default: 0.01 },
    /** length | angle | scale */
    unit: { type: String, default: "length" }
  },
  emits: ["update:modelValue"]
};
</script>

<style scoped>
@import "../../../styles/playground-tool-ui.css";

.tool-details-step-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.tool-step-label {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #e2e8f0;
  font-size: 14px;
}

.tool-step-label .ash-num-shell {
  width: 120px;
  flex-shrink: 0;
}

.tool-step-num-input {
  min-height: 34px;
  padding-top: 8px;
  padding-bottom: 8px;
}
</style>
