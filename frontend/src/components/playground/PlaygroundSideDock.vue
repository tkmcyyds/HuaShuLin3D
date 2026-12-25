<!--
  路径: frontend/src/components/playground/PlaygroundSideDock.vue
  用途: 右侧可调整宽度的场景大纲 + 属性面板
-->
<template>
  <div class="playground-side-dock" :class="{ 'is-collapsed': collapsed }">
    <Transition name="playground-side-dock-tab">
      <button
        v-if="collapsed"
        key="expand-tab"
        type="button"
        class="playground-side-dock-tab playground-side-dock-tab--collapsed"
        title="展开场景/属性面板"
        @click="$emit('update:collapsed', false)"
      >
        ◀
      </button>
    </Transition>
    <Transition name="playground-side-dock-slide">
      <div v-if="!collapsed" key="dock-body" class="playground-side-dock-body">
        <div
          class="playground-side-dock-resize"
          title="拖动调整宽度"
          @mousedown="$emit('resize-start', $event)"
        />
        <aside class="playground-side-dock-panel" :style="{ width: `${width}px` }">
          <PlaygroundSceneOutliner
            :nodes="outlinerNodes"
            :filter="outlinerFilter"
            :selected-mesh-names="selectedMeshNames"
            :inline-rename-node-id="inlineRenameNodeId"
            :inline-rename-draft="inlineRenameDraft"
            @update:filter="$emit('update:outlinerFilter', $event)"
            @select-node="(node, event) => $emit('outliner-select', node, event)"
            @toggle-expand="$emit('outliner-toggle-expand', $event)"
            @toggle-visibility="$emit('outliner-toggle-visibility', $event)"
            @toggle-lock="$emit('outliner-toggle-lock', $event)"
            @toggle-group-visibility="$emit('outliner-toggle-group-visibility', $event)"
            @toggle-group-lock="$emit('outliner-toggle-group-lock', $event)"
            @group-context-menu="$emit('outliner-group-context-menu', $event)"
            @update:inline-rename-draft="$emit('update:outlinerInlineRenameDraft', $event)"
            @commit-inline-rename="$emit('outliner-commit-inline-rename')"
            @cancel-inline-rename="$emit('outliner-cancel-inline-rename')"
          />
          <PlaygroundPropertiesPanel
            :tab="propertiesTab"
            :has-selection="hasSelection"
            :selected-count="selectedMeshCount"
            :adjust-panel-revision="adjustPanelRevision"
            :adjust-form="adjustForm"
            :adjust-fill-type="adjustFillType"
            :adjust-form-color-hex-display="adjustFormColorHexDisplay"
            :adjust-vertex-panel-active="adjustVertexPanelActive"
            :adjust-vertex-panel-index="adjustVertexPanelIndex"
            :polyhedron-options="polyhedronOptions"
            :operation-history="operationHistory"
            :operation-history-cursor="operationHistoryCursor"
            :scene-operation-history-length="sceneOperationHistoryLength"
            :constraint-types="constraintTypes"
            :constraint-type="constraintType"
            @update:tab="$emit('update:propertiesTab', $event)"
            @update:constraint-type="$emit('update:constraintType', $event)"
            @apply-adjust-name="$emit('apply-adjust-name')"
            @apply-adjust-color="$emit('apply-adjust-color')"
            @apply-adjust-transform="$emit('apply-adjust-transform')"
            @apply-adjust-vertex="$emit('apply-adjust-vertex')"
            @rebuild-adjust-shape="$emit('rebuild-adjust-shape')"
            @revert-history="$emit('revert-history', $event)"
            @revert-history-all="$emit('revert-history-all')"
            @redo-history-all="$emit('redo-history-all')"
            @apply-constraint="$emit('apply-constraint')"
          />
          <button
            type="button"
            class="playground-side-dock-tab playground-side-dock-tab--collapse"
            title="收起面板"
            @click="$emit('update:collapsed', true)"
          >
            ▶
          </button>
        </aside>
      </div>
    </Transition>
  </div>
</template>

<script>
import PlaygroundSceneOutliner from "./PlaygroundSceneOutliner.vue";
import PlaygroundPropertiesPanel from "./PlaygroundPropertiesPanel.vue";

export default {
  name: "PlaygroundSideDock",
  components: { PlaygroundSceneOutliner, PlaygroundPropertiesPanel },
  props: {
    collapsed: { type: Boolean, default: false },
    width: { type: Number, default: 280 },
    outlinerNodes: { type: Array, default: () => [] },
    outlinerFilter: { type: String, default: "" },
    selectedMeshNames: { type: Array, default: () => [] },
    hasSelection: { type: Boolean, default: false },
    selectedMeshCount: { type: Number, default: 0 },
    propertiesTab: { type: String, default: "transform" },
    adjustPanelRevision: { type: Number, default: 0 },
    adjustForm: { type: Object, required: true },
    adjustFillType: { type: String, default: "solid" },
    adjustFormColorHexDisplay: { type: String, default: "" },
    adjustVertexPanelActive: { type: Boolean, default: false },
    adjustVertexPanelIndex: { type: Number, default: -1 },
    polyhedronOptions: { type: Array, default: () => [] },
    operationHistory: { type: Array, default: () => [] },
    operationHistoryCursor: { type: Number, default: -1 },
    sceneOperationHistoryLength: { type: Number, default: 0 },
    constraintTypes: { type: Array, default: () => [] },
    constraintType: { type: String, default: "equal-width" },
    inlineRenameNodeId: { type: String, default: null },
    inlineRenameDraft: { type: String, default: "" }
  },
  emits: [
    "update:collapsed",
    "update:outlinerFilter",
    "update:propertiesTab",
    "update:constraintType",
    "resize-start",
    "outliner-select",
    "outliner-toggle-expand",
    "outliner-toggle-visibility",
    "outliner-toggle-lock",
    "outliner-toggle-group-visibility",
    "outliner-toggle-group-lock",
    "outliner-group-context-menu",
    "update:outlinerInlineRenameDraft",
    "outliner-commit-inline-rename",
    "outliner-cancel-inline-rename",
    "apply-adjust-name",
    "apply-adjust-color",
    "apply-adjust-transform",
    "apply-adjust-vertex",
    "rebuild-adjust-shape",
    "revert-history",
    "revert-history-all",
    "redo-history-all",
    "apply-constraint"
  ]
};
</script>
