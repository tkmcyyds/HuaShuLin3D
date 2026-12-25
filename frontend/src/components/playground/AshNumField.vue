<!--
  路径: frontend/src/components/playground/AshNumField.vue
  用途: 带前缀/后缀单位的数字输入（长度 mm、角度 °、缩放 倍等）
-->
<template>
  <div
    class="ash-num-shell"
    :class="{
      'ash-num-shell--has-suffix': !!unitLabel,
      'ash-num-shell--has-prefix': !!prefix
    }"
  >
    <span v-if="prefix" class="ash-num-prefix">{{ prefix }}</span>
    <input
      :class="inputClass"
      type="number"
      :value="displayValue"
      :step="step"
      :min="min"
      :title="title"
      @input="onInput"
      @change="onChange"
    />
    <span v-if="unitLabel" class="ash-num-suffix" aria-hidden="true">{{ unitLabel }}</span>
  </div>
</template>

<script>
import { PLAYGROUND_UNIT_ANGLE, PLAYGROUND_UNIT_LENGTH, PLAYGROUND_UNIT_SCALE } from "../../constants/playgroundConstants.js";

const RAD_TO_DEG = 180 / Math.PI;
const DEG_TO_RAD = Math.PI / 180;

/**
 * @typedef {'length'|'angle'|'scale'|''} UnitKind
 * length → mm；angle → °（可选弧度存储）；scale → 倍
 */
export default {
  name: "AshNumField",
  props: {
    modelValue: { type: Number, default: 0 },
    /** 左侧轴标签，如 L、X */
    prefix: { type: String, default: "" },
    /**
     * 单位种类或字面量；length/angle/scale 映射为 mm/°/倍
     */
    unit: { type: String, default: "length" },
    inputClass: { type: String, default: "ash-num" },
    step: { type: [Number, String], default: 0.1 },
    min: { type: [Number, String], default: undefined },
    title: { type: String, default: "" },
    /** 为 true 时 modelValue 为弧度，界面以度显示与编辑 */
    angleInRadians: { type: Boolean, default: false }
  },
  emits: ["update:modelValue", "change"],
  computed: {
    unitLabel() {
      if (this.unit === "length") {
        return PLAYGROUND_UNIT_LENGTH;
      }
      if (this.unit === "angle") {
        return PLAYGROUND_UNIT_ANGLE;
      }
      if (this.unit === "scale") {
        return PLAYGROUND_UNIT_SCALE;
      }
      return this.unit || "";
    },
    displayValue() {
      const n = Number(this.modelValue);
      if (!Number.isFinite(n)) {
        return "";
      }
      if (this.angleInRadians) {
        return Math.round(n * RAD_TO_DEG * 1e6) / 1e6;
      }
      return n;
    }
  },
  methods: {
    parseAndEmit(raw) {
      const parsed = parseFloat(raw);
      if (!Number.isFinite(parsed)) {
        return;
      }
      let next = parsed;
      if (this.angleInRadians) {
        next = parsed * DEG_TO_RAD;
      }
      if (this.min != null && this.min !== "") {
        const minN = Number(this.min);
        if (Number.isFinite(minN)) {
          const compare = this.angleInRadians ? minN * DEG_TO_RAD : minN;
          next = Math.max(compare, next);
        }
      }
      this.$emit("update:modelValue", next);
    },
    onInput(ev) {
      this.parseAndEmit(ev?.target?.value);
    },
    onChange(ev) {
      this.parseAndEmit(ev?.target?.value);
      this.$emit("change", ev);
    }
  }
};
</script>

<style scoped>
@import "../../styles/playground-tool-ui.css";
</style>
