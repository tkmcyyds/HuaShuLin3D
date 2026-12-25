<!--
  路径: frontend/src/components/playground/FillDirectionField.vue
  用途: 纹理/图片填充方向（预设 + 角度）
-->
<template>
  <div class="fill-direction-field">
    <span class="ash-label">方向</span>
    <div class="fill-direction-row">
      <div class="fill-direction-presets">
        <button
          v-for="preset in presets"
          :key="preset.id"
          type="button"
          class="fill-direction-preset"
          :class="{ 'fill-direction-preset--active': isPresetActive(preset.angle) }"
          :title="`${preset.angle}°`"
          @click="$emit('update:modelValue', preset.angle)"
        >
          {{ preset.label }}
        </button>
      </div>
      <label class="fill-direction-angle">
        <input
          class="fill-direction-angle-input"
          type="number"
          min="0"
          max="359"
          step="1"
          :value="normalizedAngle"
          @change="onAngleInput"
        />
        <span class="fill-direction-angle-unit">°</span>
      </label>
    </div>
  </div>
</template>

<script>
import { FILL_DIRECTION_PRESETS } from "../../constants/builtinTextures.js";

export default {
  name: "FillDirectionField",
  props: {
    modelValue: { type: Number, default: 0 }
  },
  emits: ["update:modelValue"],
  data() {
    return {
      presets: FILL_DIRECTION_PRESETS
    };
  },
  computed: {
    normalizedAngle() {
      return this.normalizeAngle(this.modelValue);
    }
  },
  methods: {
    normalizeAngle(value) {
      const n = Math.round(Number(value) || 0);
      return ((n % 360) + 360) % 360;
    },
    isPresetActive(angle) {
      return this.normalizedAngle === this.normalizeAngle(angle);
    },
    onAngleInput(evt) {
      this.$emit("update:modelValue", this.normalizeAngle(evt.target?.value));
    }
  }
};
</script>

<style scoped>
@import "../../styles/playground-tool-ui.css";

.fill-direction-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;
}

.fill-direction-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.fill-direction-presets {
  display: grid;
  grid-template-columns: repeat(8, 28px);
  gap: 4px;
}

.fill-direction-preset {
  width: 28px;
  height: 28px;
  padding: 0;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(30, 41, 59, 0.9);
  color: #cbd5e1;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    background 0.2s ease,
    color 0.2s ease;
}

.fill-direction-preset:hover {
  border-color: rgba(56, 189, 248, 0.35);
  color: #f8fafc;
}

.fill-direction-preset--active {
  border-color: #38bdf8;
  background: rgba(56, 189, 248, 0.18);
  color: #7dd3fc;
}

.fill-direction-angle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}

.fill-direction-angle-input {
  width: 52px;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(15, 23, 42, 0.85);
  color: #e2e8f0;
  font-size: 13px;
  text-align: center;
}

.fill-direction-angle-unit {
  color: #94a3b8;
  font-size: 12px;
}
</style>
