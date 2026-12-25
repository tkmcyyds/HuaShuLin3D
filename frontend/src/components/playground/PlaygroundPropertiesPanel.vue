<!--
  路径: frontend/src/components/playground/PlaygroundPropertiesPanel.vue
  用途: 常驻属性检查器（变换 / 历史 / 约束）
-->
<template>
  <div class="side-dock-section side-dock-section--properties">
    <div class="side-dock-section-header">
      <span>属性</span>
    </div>
    <div class="properties-tabs">
      <div
        class="properties-indicator"
        :class="`properties-indicator--${tab}`"
      ></div>
      <button
        type="button"
        class="properties-tab"
        :class="{ 'is-active': tab === 'transform' }"
        @click="$emit('update:tab', 'transform')"
      >
        变换
      </button>
      <button
        type="button"
        class="properties-tab"
        :class="{ 'is-active': tab === 'history' }"
        @click="$emit('update:tab', 'history')"
      >
        历史
      </button>
      <button
        type="button"
        class="properties-tab"
        :class="{ 'is-active': tab === 'constraints' }"
        @click="$emit('update:tab', 'constraints')"
      >
        约束
      </button>
    </div>
    <div class="side-dock-section-body properties-panel-body">
      <Transition name="properties-switch" mode="out-in">
        <div :key="tab" class="properties-tab-pane">
          <template v-if="tab === 'transform'">
            <p v-if="!hasSelection" class="properties-hint">选中形状后可编辑属性。</p>
            <p v-else-if="selectedCount > 1" class="properties-hint">
              已选中 {{ selectedCount }} 个形状。单选时可编辑详细参数。
            </p>
            <ToolDetailsAdjust
              v-else
              :has-selection="hasSelection"
              :selected-count="selectedCount"
              :adjust-panel-revision="adjustPanelRevision"
              :adjust-form="adjustForm"
              :adjust-fill-type="adjustFillType"
              :adjust-form-color-hex-display="adjustFormColorHexDisplay"
              :adjust-vertex-panel-active="adjustVertexPanelActive"
              :adjust-vertex-panel-index="adjustVertexPanelIndex"
              :polyhedron-options="polyhedronOptions"
              @apply-adjust-name="$emit('apply-adjust-name')"
              @apply-adjust-color="$emit('apply-adjust-color')"
              @apply-adjust-transform="$emit('apply-adjust-transform')"
              @apply-adjust-vertex="$emit('apply-adjust-vertex')"
              @rebuild-adjust-shape="$emit('rebuild-adjust-shape')"
            />
          </template>
          <template v-else-if="tab === 'history'">
            <p v-if="selectedCount > 1" class="properties-hint">
              单选一个形状可查看该形状的操作历史。
            </p>
            <template v-else>
              <div class="properties-history-pane">
                <p v-if="selectedCount === 0" class="properties-hint properties-hint--subtle">
                  显示全部操作记录
                </p>
                <div v-if="operationHistory.length" class="properties-history-actions">
                  <button
                    type="button"
                    class="properties-history-action-btn"
                    :disabled="!canUndoAllHistory"
                    @click="$emit('revert-history-all')"
                  >
                    撤销所有步骤
                  </button>
                  <button
                    type="button"
                    class="properties-history-action-btn"
                    :disabled="!canRedoAllHistory"
                    @click="$emit('redo-history-all')"
                  >
                    重做所有步骤
                  </button>
                </div>
                <ul v-if="operationHistory.length" class="properties-history-list">
                  <li
                    v-for="(item, idx) in operationHistory"
                    :key="item.id || idx"
                    class="properties-history-item"
                    :class="{ 'is-undone': isHistoryItemUndone(item) }"
                    @click="$emit('revert-history', idx)"
                  >
                    <span class="properties-history-label">
                      <span
                        v-if="showGlobalShapeName && historyShapeLabel(item)"
                        class="properties-history-shape"
                      >{{ historyShapeLabel(item) }}</span>
                      <span>{{ item.label || item.type }}</span>
                    </span>
                    <span class="properties-history-time">{{ formatTime(item.at) }}</span>
                  </li>
                </ul>
                <p v-else class="properties-hint">暂无操作历史。</p>
              </div>
            </template>
          </template>
          <template v-else-if="tab === 'constraints'">
            <p v-if="selectedCount < 2" class="properties-hint">请至少选中两个形状以应用约束。</p>
            <template v-else>
              <select
                class="properties-constraint-select"
                :value="constraintType"
                @change="$emit('update:constraintType', $event.target.value)"
              >
                <option v-for="c in constraintTypes" :key="c.id" :value="c.id">{{ c.label }}</option>
              </select>
              <button type="button" class="properties-apply-btn" @click="$emit('apply-constraint')">
                应用约束
              </button>
            </template>
          </template>
        </div>
      </Transition>
    </div>
  </div>
</template>

<script>
import ToolDetailsAdjust from "./panels/ToolDetailsAdjust.vue";

export default {
  name: "PlaygroundPropertiesPanel",
  components: { ToolDetailsAdjust },
  props: {
    tab: { type: String, default: "transform" },
    hasSelection: { type: Boolean, default: false },
    selectedCount: { type: Number, default: 0 },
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
    constraintType: { type: String, default: "equal-width" }
  },
  emits: [
    "update:tab",
    "update:constraintType",
    "apply-adjust-name",
    "apply-adjust-color",
    "apply-adjust-transform",
    "apply-adjust-vertex",
    "rebuild-adjust-shape",
    "revert-history",
    "revert-history-all",
    "redo-history-all",
    "apply-constraint"
  ],
  computed: {
    /** 未选中形状时展示全局历史，需标注形状名称 */
    showGlobalShapeName() {
      return this.selectedCount === 0;
    },
    /** 是否可撤销至初始状态 */
    canUndoAllHistory() {
      return this.operationHistoryCursor >= 0;
    },
    /** 是否可重做至最新步骤 */
    canRedoAllHistory() {
      return (
        this.sceneOperationHistoryLength > 0 &&
        this.operationHistoryCursor < this.sceneOperationHistoryLength - 1
      );
    }
  },
  methods: {
    isHistoryItemUndone(item) {
      return Number.isFinite(item?.fullIndex) && item.fullIndex > this.operationHistoryCursor;
    },
    historyShapeLabel(item) {
      if (item?.shapeName) {
        return item.shapeName;
      }
      if (Array.isArray(item?.shapeNames) && item.shapeNames.length) {
        return item.shapeNames.length === 1
          ? item.shapeNames[0]
          : `${item.shapeNames.length} 个形状`;
      }
      return "";
    },
    formatTime(iso) {
      if (!iso) {
        return "";
      }
      try {
        const d = new Date(iso);
        return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
      } catch {
        return "";
      }
    }
  }
};
</script>
