<!--
  路径: frontend/src/components/playground/panels/ToolDetailsVisibility.vue
  用途: 隐藏/显示形状工具细节面板
-->
<template>
  <div class="tool-details-visibility">
    <label class="tool-toggle">
      <input ref="hideCheckbox" type="checkbox" @change="$emit('hide-checkbox-change', $event)" />
      隐藏选中形状
    </label>
    <span v-if="!hasSelection" class="tool-hint">请先选中形状，再勾选切换显隐</span>
  </div>
</template>

<script>
export default {
  name: "ToolDetailsVisibility",
  props: {
    hasSelection: { type: Boolean, required: true }
  },
  emits: ["hide-checkbox-change"],
  methods: {
    /** 供 playground 同步勾选与半选状态 */
    applyCheckboxState(checked, indeterminate) {
      const el = this.$refs.hideCheckbox;
      if (!el) {
        return;
      }
      el.checked = checked;
      el.indeterminate = indeterminate;
    }
  }
};
</script>

<style scoped>
@import "../../../styles/playground-tool-ui.css";
</style>
