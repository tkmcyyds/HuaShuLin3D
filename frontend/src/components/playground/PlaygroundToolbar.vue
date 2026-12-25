<!--
  路径: frontend/src/components/playground/PlaygroundToolbar.vue
  用途: Playground 左侧建模工具栏（图标按钮分组）
-->
<template>
  <aside class="toolbar toolbar--responsive-bottom" aria-label="建模工具栏">
    <template v-for="(group, gi) in toolGroups" :key="'g-' + gi">
      <div class="tool-group">
        <button
          v-for="tool in group"
          :key="tool.id"
          type="button"
          class="tool-icon-btn"
          :class="{ active: activeToolId === tool.id }"
          :title="tool.label"
          @click="$emit('select-tool', tool)"
        >
          <span class="icon-sprite" aria-hidden="true" v-html="tool.svg" />
        </button>
      </div>
      <div
        v-if="gi < toolGroups.length - 1"
        class="tool-divider"
        role="presentation"
      />
    </template>
  </aside>
</template>

<script>
/** @see frontend/src/components/playground/PlaygroundToolbar.vue */
export default {
  name: "PlaygroundToolbar",
  props: {
    toolGroups: { type: Array, required: true },
    activeToolId: { type: String, default: null }
  },
  emits: ["select-tool"]
};
</script>

<style scoped>
@import "../../styles/playground-tool-ui.css";
</style>
