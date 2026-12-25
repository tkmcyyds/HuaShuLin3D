<!--
  路径: frontend/src/components/playground/PlaygroundSceneOutliner.vue
  用途: 场景大纲树
-->
<template>
  <div class="side-dock-section side-dock-section--outliner">
    <div class="side-dock-section-header">
      <span>场景</span>
    </div>
    <input
      class="outliner-search"
      type="search"
      placeholder="搜索形状…"
      :value="filter"
      @input="$emit('update:filter', $event.target.value)"
    />
    <div class="side-dock-section-body">
      <ul class="outliner-list" role="tree">
        <li
          v-for="node in nodes"
          :key="node.id"
          class="outliner-item"
          :class="{
            'is-selected': isNodeSelected(node),
            'is-renaming': inlineRenameNodeId === node.id
          }"
          role="treeitem"
          :style="{ paddingLeft: `${8 + node.depth * 14}px` }"
          @click="onNodeClick(node, $event)"
          @contextmenu.prevent="onNodeContextMenu(node, $event)"
        >
          <span
            v-if="node.type === 'group' || node.type === 'component'"
            class="outliner-item-icon"
            @click.stop="$emit('toggle-expand', node.id)"
          >
            {{ node.expanded === false ? "▸" : "▾" }}
          </span>
          <span v-else class="outliner-item-icon">◆</span>
          <input
            v-if="inlineRenameNodeId === node.id"
            ref="renameInput"
            class="outliner-item-rename-input"
            type="text"
            :value="inlineRenameDraft"
            @input="$emit('update:inlineRenameDraft', $event.target.value)"
            @keydown.enter.prevent="onRenameCommit"
            @keydown.esc.prevent="onRenameCancel"
            @blur="onRenameCommit"
            @click.stop
          />
          <span v-else class="outliner-item-label" :title="node.label">{{ node.label }}</span>
          <span
            v-if="node.type === 'shape' || node.type === 'group' || node.type === 'component'"
            class="outliner-item-actions"
          >
            <button
              type="button"
              class="outliner-action-btn"
              :class="{ 'is-off': node.hidden }"
              :title="node.type === 'shape' ? '可见性' : '编组可见性'"
              @click.stop="onToggleVisibility(node)"
            >
              {{ node.hidden ? "○" : "●" }}
            </button>
            <button
              type="button"
              class="outliner-action-btn"
              :class="{ 'is-locked': node.locked }"
              :title="node.type === 'shape' ? '锁定' : '编组锁定'"
              @click.stop="onToggleLock(node)"
            >
              {{ node.locked ? "🔒" : "🔓" }}
            </button>
          </span>
        </li>
      </ul>
      <p v-if="!nodes.length" class="properties-hint">场景中暂无形状。</p>
    </div>
  </div>
</template>

<script>
export default {
  name: "PlaygroundSceneOutliner",
  props: {
    nodes: { type: Array, default: () => [] },
    filter: { type: String, default: "" },
    selectedMeshNames: { type: Array, default: () => [] },
    inlineRenameNodeId: { type: String, default: null },
    inlineRenameDraft: { type: String, default: "" }
  },
  emits: [
    "update:filter",
    "select-node",
    "toggle-expand",
    "toggle-visibility",
    "toggle-lock",
    "toggle-group-visibility",
    "toggle-group-lock",
    "group-context-menu",
    "update:inlineRenameDraft",
    "commit-inline-rename",
    "cancel-inline-rename"
  ],
  watch: {
    inlineRenameNodeId(id) {
      if (!id) {
        return;
      }
      this.$nextTick(() => {
        const input = this.$refs.renameInput;
        const el = Array.isArray(input) ? input[0] : input;
        if (el) {
          el.focus();
          el.select();
        }
      });
    }
  },
  methods: {
    isNodeSelected(node) {
      if (node.type === "shape") {
        return this.selectedMeshNames.includes(node.shapeName);
      }
      if (node.type === "group" || node.type === "component") {
        return false;
      }
      return false;
    },
    onNodeClick(node, event) {
      if (this.inlineRenameNodeId === node.id) {
        return;
      }
      this.$emit("select-node", node, event);
    },
    onNodeContextMenu(node, event) {
      event.stopPropagation();
      this.$emit("group-context-menu", { node, event });
    },
    onToggleVisibility(node) {
      if (node.type === "shape" && node.shapeName) {
        this.$emit("toggle-visibility", node.shapeName);
        return;
      }
      if (node.type === "group" || node.type === "component") {
        this.$emit("toggle-group-visibility", node.id);
      }
    },
    onToggleLock(node) {
      if (node.type === "shape" && node.shapeName) {
        this.$emit("toggle-lock", node.shapeName);
        return;
      }
      if (node.type === "group" || node.type === "component") {
        this.$emit("toggle-group-lock", node.id);
      }
    },
    onRenameCommit() {
      this.$emit("commit-inline-rename");
    },
    onRenameCancel() {
      this.$emit("cancel-inline-rename");
    }
  }
};
</script>
