<!--
  路径: frontend/src/components/playground/panels/ToolDetailsCustomDraw.vue
  用途: 自定义形状工具细节面板
-->
<template>
<div class="tool-details-custom-draw">
              <p class="tool-hint">
                在世界坐标 z = 0 的平面上取格点：左键先定端点的 x、y；再沿过该点的
                世界 Z 方向取 z。至少 3 个端点后按 Enter
                闭合；
              </p>
              <p class="tool-hint">
                已确定端点：{{ customDrawVerticesCount }}；{{ customDrawPhaseHint }}
              </p>
              <button
                type="button"
                class="btn secondary"
                @click="$emit('clear-custom-draw')"
              >
                清空当前折线
              </button>
            </div>
</template>

<script>
export default {
  name: "ToolDetailsCustomDraw",
  props: {
    customDrawVerticesCount: Number,
    customDrawPhaseHint: String
  },
  emits: ["clear-custom-draw"]
};
</script>

<style scoped>
@import "../../../styles/playground-tool-ui.css";
</style>
