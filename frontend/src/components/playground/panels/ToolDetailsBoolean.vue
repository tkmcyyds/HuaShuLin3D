<!--
  路径: frontend/src/components/playground/panels/ToolDetailsBoolean.vue
  用途: 布尔运算工具面板
-->
<template>
  <div class="tool-details-boolean">
    <div class="ash-field">
      <label class="ash-label">运算类型</label>
      <AshSelect v-model="localOpMode" :options="opModeOptions" />
    </div>
    <label class="tool-toggle">
      <input
        type="checkbox"
        :checked="destructive"
        @change="$emit('update:destructive', $event.target.checked)"
      />
      不保留原形状
    </label>
    <button type="button" class="properties-apply-btn" :disabled="!canApply" @click="$emit('apply')">
      执行布尔运算
    </button>
  </div>
</template>

<script>
import AshSelect from "../AshSelect.vue";

export default {
  name: "ToolDetailsBoolean",
  components: { AshSelect },
  props: {
    opMode: { type: String, default: "union" },
    destructive: { type: Boolean, default: true },
    canApply: { type: Boolean, default: false }
  },
  emits: ["update:opMode", "update:destructive", "apply"],
  data() {
    return {
      opModeOptions: [
        { value: "union", label: "并集" },
        { value: "subtract", label: "差集" },
        { value: "intersect", label: "交集" }
      ]
    };
  },
  computed: {
    localOpMode: {
      get() {
        return this.opMode;
      },
      set(value) {
        this.$emit("update:opMode", value);
      }
    }
  }
};
</script>
