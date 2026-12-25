<!--
  路径: frontend/src/components/playground/panels/ToolDetailsMarquee.vue
  用途: 框选工具细节面板
-->
<template>
  <div class="tool-details-marquee">
    <label class="tool-toggle">
      <input v-model="boxSelect" type="checkbox" />
      启用矩形框选
    </label>
    <label class="tool-toggle">
      <input v-model="multiSelect" type="checkbox" />
      启用多选
    </label>
  </div>
</template>

<script>
export default {
  name: "ToolDetailsMarquee",
  props: {
    boxSelectEnabled: { type: Boolean, required: true },
    multiSelectEnabled: { type: Boolean, required: true }
  },
  emits: ["update:boxSelectEnabled", "update:multiSelectEnabled"],
  computed: {
    boxSelect: {
      get() {
        return this.boxSelectEnabled;
      },
      set(v) {
        this.$emit("update:boxSelectEnabled", v);
      }
    },
    multiSelect: {
      get() {
        return this.multiSelectEnabled;
      },
      set(v) {
        this.$emit("update:multiSelectEnabled", v);
      }
    }
  }
};
</script>

<style scoped>
@import "../../../styles/playground-tool-ui.css";
</style>
