<!--
  路径: frontend/src/components/playground/panels/ToolDetailsAdjust.vue
  用途: 调整工具细节面板
-->
<template>
<div class="tool-details-adjust tool-details-adjust--dock" :key="'adjust-' + adjustPanelRevision">
              <p v-if="!hasSelection" class="tool-hint">请选中一个形状查看参数。</p>
              <template v-else-if="selectedCount === 1">
                <div
                  class="adjust-mesh-name"
                  :class="{ 'adjust-mesh-name--solo': adjustFillType !== 'solid' }"
                >
                  <div class="ash-field">
                    <label class="ash-label" for="adjust-mesh-name-input">名称</label>
                    <input
                      id="adjust-mesh-name-input"
                      v-model.trim="adjustForm.meshName"
                      class="adjust-input"
                      type="text"
                      maxlength="64"
                      placeholder="输入形状名称"
                      @change="$emit('apply-adjust-name')"
                      @blur="$emit('apply-adjust-name')"
                    />
                  </div>
                  <div v-if="adjustFillType === 'solid'" class="ash-field">
                    <label class="ash-label" for="adjust-color">颜色</label>
                    <div class="ash-color-field adjust-color-field" title="点击选择颜色">
                      <span
                        class="ash-color-swatch"
                        :style="{ backgroundColor: adjustForm.color }"
                        aria-hidden="true"
                      ></span>
                      <input
                        id="adjust-color"
                        v-model="adjustForm.color"
                        class="ash-color-input-native"
                        type="color"
                        aria-label="形状颜色"
                        @input="$emit('apply-adjust-color')"
                      />
                      <span class="ash-color-hex">{{ adjustFormColorHexDisplay }}</span>
                    </div>
                  </div>
                </div>
                <div class="adjust-scroll-panel">
                  <div class="adjust-detail-body">
                    <p class="adjust-section-title">变换</p>
                    <div class="adjust-row adjust-row--triple">
                      <label class="adjust-k">定位</label>
                      <AshNumField
                        v-model.number="adjustForm.posX"
                        prefix="X"
                        unit="length"
                        input-class="adjust-input"
                        :step="0.1"
                        title="定位 X"
                        @change="$emit('apply-adjust-transform')"
                      />
                      <AshNumField
                        v-model.number="adjustForm.posY"
                        prefix="Y"
                        unit="length"
                        input-class="adjust-input"
                        :step="0.1"
                        title="定位 Y"
                        @change="$emit('apply-adjust-transform')"
                      />
                      <AshNumField
                        v-model.number="adjustForm.posZ"
                        prefix="Z"
                        unit="length"
                        input-class="adjust-input"
                        :step="0.1"
                        title="定位 Z"
                        @change="$emit('apply-adjust-transform')"
                      />
                    </div>
                    <div class="adjust-row adjust-row--triple">
                      <label class="adjust-k">旋转</label>
                      <AshNumField
                        v-model.number="adjustForm.rotX"
                        prefix="X"
                        unit="angle"
                        angle-in-radians
                        input-class="adjust-input"
                        :step="0.1"
                        title="旋转 X"
                        @change="$emit('apply-adjust-transform')"
                      />
                      <AshNumField
                        v-model.number="adjustForm.rotY"
                        prefix="Y"
                        unit="angle"
                        angle-in-radians
                        input-class="adjust-input"
                        :step="0.1"
                        title="旋转 Y"
                        @change="$emit('apply-adjust-transform')"
                      />
                      <AshNumField
                        v-model.number="adjustForm.rotZ"
                        prefix="Z"
                        unit="angle"
                        angle-in-radians
                        input-class="adjust-input"
                        :step="0.1"
                        title="旋转 Z"
                        @change="$emit('apply-adjust-transform')"
                      />
                    </div>
                    <div class="adjust-row adjust-row--triple">
                      <label class="adjust-k">缩放</label>
                      <AshNumField
                        v-model.number="adjustForm.scaleX"
                        prefix="X"
                        unit="scale"
                        input-class="adjust-input"
                        :step="0.05"
                        :min="0.05"
                        title="缩放 X"
                        @change="$emit('apply-adjust-transform')"
                      />
                      <AshNumField
                        v-model.number="adjustForm.scaleY"
                        prefix="Y"
                        unit="scale"
                        input-class="adjust-input"
                        :step="0.05"
                        :min="0.05"
                        title="缩放 Y"
                        @change="$emit('apply-adjust-transform')"
                      />
                      <AshNumField
                        v-model.number="adjustForm.scaleZ"
                        prefix="Z"
                        unit="scale"
                        input-class="adjust-input"
                        :step="0.05"
                        :min="0.05"
                        title="缩放 Z"
                        @change="$emit('apply-adjust-transform')"
                      />
                    </div>
                    <template v-if="adjustForm.shapeKind === 'cube'">
                      <p class="adjust-section-title">立方体尺寸</p>
                      <div class="adjust-row adjust-row--triple">
                        <label class="adjust-k">尺寸</label>
                        <AshNumField
                          v-model.number="adjustForm.boxW"
                          prefix="L"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="长 L"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                        <AshNumField
                          v-model.number="adjustForm.boxH"
                          prefix="W"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="宽 W"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                        <AshNumField
                          v-model.number="adjustForm.boxD"
                          prefix="H"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="高 H"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                      </div>
                    </template>
                    <template v-else-if="adjustForm.shapeKind === 'prismFrustum'">
                      <p class="adjust-section-title">棱台</p>
                      <div class="adjust-row adjust-row--triple">
                        <label class="adjust-k">参数</label>
                        <AshNumField
                          v-model.number="adjustForm.prismSides"
                          prefix="N"
                          :step="1"
                          :min="3"
                          input-class="adjust-input"
                          title="棱数 N"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                        <AshNumField
                          v-model.number="adjustForm.prismBottomSize"
                          prefix="Sb"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="下底尺寸 Sb"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                        <AshNumField
                          v-model.number="adjustForm.prismTopSize"
                          prefix="St"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="上底尺寸 St"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                      </div>
                      <div class="adjust-row">
                        <label class="adjust-k">高度</label>
                        <AshNumField
                          v-model.number="adjustForm.prismHeight"
                          prefix="H"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="高度 H"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                      </div>
                    </template>
                    <template v-else-if="adjustForm.shapeKind === 'sphere'">
                      <p class="adjust-section-title">球体</p>
                      <div class="adjust-row">
                        <label class="adjust-k">半径</label>
                        <AshNumField
                          v-model.number="adjustForm.sphereRadius"
                          prefix="R"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="半径 R"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                      </div>
                    </template>
                    <template v-else-if="adjustForm.shapeKind === 'cylinder'">
                      <p class="adjust-section-title">圆柱</p>
                      <div class="adjust-row adjust-row--triple">
                        <label class="adjust-k">尺寸</label>
                        <AshNumField
                          v-model.number="adjustForm.cylRadius"
                          prefix="R"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="半径 R"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                        <AshNumField
                          v-model.number="adjustForm.cylHeight"
                          prefix="H"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="高度 H"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                      </div>
                    </template>
                    <template v-else-if="adjustForm.shapeKind === 'cone'">
                      <p class="adjust-section-title">圆锥</p>
                      <div class="adjust-row adjust-row--triple">
                        <label class="adjust-k">尺寸</label>
                        <AshNumField
                          v-model.number="adjustForm.coneRadius"
                          prefix="R"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="底面半径 R"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                        <AshNumField
                          v-model.number="adjustForm.coneHeight"
                          prefix="H"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="高度 H"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                      </div>
                    </template>
                    <template v-else-if="adjustForm.shapeKind === 'frustum'">
                      <p class="adjust-section-title">圆台</p>
                      <div class="adjust-row adjust-row--triple">
                        <label class="adjust-k">半径</label>
                        <AshNumField
                          v-model.number="adjustForm.frustumRadiusBottom"
                          prefix="Rb"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="下底半径 Rb"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                        <AshNumField
                          v-model.number="adjustForm.frustumRadiusTop"
                          prefix="Rt"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="上底半径 Rt"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                        <AshNumField
                          v-model.number="adjustForm.frustumHeight"
                          prefix="H"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="高度 H"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                      </div>
                    </template>
                    <template v-else-if="adjustForm.shapeKind === 'ellipsoid'">
                      <p class="adjust-section-title">椭球</p>
                      <div class="adjust-row adjust-row--triple">
                        <label class="adjust-k">半径</label>
                        <AshNumField
                          v-model.number="adjustForm.ellipsoidRx"
                          prefix="Rx"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="X 轴半径 Rx"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                        <AshNumField
                          v-model.number="adjustForm.ellipsoidRy"
                          prefix="Ry"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="Y 轴半径 Ry"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                        <AshNumField
                          v-model.number="adjustForm.ellipsoidRz"
                          prefix="Rz"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="Z 轴半径 Rz"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                      </div>
                    </template>
                    <template v-else-if="adjustForm.shapeKind === 'polyhedron'">
                      <p class="adjust-section-title">多面体</p>
                      <div class="adjust-row">
                        <label class="adjust-k">种类</label>
                        <div class="ash-select-shell ash-select-shell--stretch">
                          <select
                            v-model.number="adjustForm.polyType"
                            class="ash-select"
                            @change="$emit('rebuild-adjust-shape')"
                          >
                            <option
                              v-for="opt in polyhedronOptions"
                              :key="opt.type"
                              :value="opt.type"
                            >
                              {{ opt.label }}
                            </option>
                          </select>
                        </div>
                      </div>
                      <div class="adjust-row">
                        <label class="adjust-k">尺寸</label>
                        <AshNumField
                          v-model.number="adjustForm.polySize"
                          prefix="S"
                          unit="length"
                          input-class="adjust-input"
                          :step="0.1"
                          :min="0.01"
                          title="尺寸 S"
                          @change="$emit('rebuild-adjust-shape')"
                        />
                      </div>
                    </template>
                    <template v-else-if="adjustForm.shapeKind === 'customSolid' || adjustForm.shapeKind === 'customPolyline'">
                      <p class="adjust-section-title">自定义形状</p>
                      <p v-if="!adjustVertexPanelActive" class="tool-hint">
                        点击形状上的端点小球可选中端点，并在下方编辑局部坐标。
                      </p>
                      <template v-else>
                        <p class="adjust-section-title">
                          端点 #{{ adjustVertexPanelIndex + 1 }}（局部坐标）
                        </p>
                        <div class="adjust-row adjust-row--triple">
                          <label class="adjust-k">坐标</label>
                          <AshNumField
                            v-model.number="adjustForm.vertexLocalX"
                            prefix="X"
                            unit="length"
                            input-class="adjust-input"
                            :step="0.1"
                            title="端点局部 X"
                            @change="$emit('apply-adjust-vertex')"
                          />
                          <AshNumField
                            v-model.number="adjustForm.vertexLocalY"
                            prefix="Y"
                            unit="length"
                            input-class="adjust-input"
                            :step="0.1"
                            title="端点局部 Y"
                            @change="$emit('apply-adjust-vertex')"
                          />
                          <AshNumField
                            v-model.number="adjustForm.vertexLocalZ"
                            prefix="Z"
                            unit="length"
                            input-class="adjust-input"
                            :step="0.1"
                            title="端点局部 Z"
                            @change="$emit('apply-adjust-vertex')"
                          />
                        </div>
                      </template>
                    </template>
                    <template v-else>
                      <p class="adjust-section-title adjust-hint-muted">
                        未记录类型的形状：可改位置与颜色；尺寸请用拉伸工具或重新添加。
                      </p>
                    </template>
                  </div>
                </div>
              </template>
              <p v-else class="tool-hint">选中一个形状以编辑参数。</p>
            </div>
</template>

<script>
import AshNumField from "../AshNumField.vue";

export default {
  name: "ToolDetailsAdjust",
  components: { AshNumField },
  props: {
    hasSelection: Boolean,
    selectedCount: Number,
    adjustPanelRevision: Number,
    adjustForm: { type: Object, required: true },
    adjustFillType: { type: String, default: "solid" },
    adjustFormColorHexDisplay: String,
    adjustVertexPanelActive: Boolean,
    adjustVertexPanelIndex: Number,
    polyhedronOptions: { type: Array, required: true }
  },
  emits: [
    "apply-adjust-name",
    "apply-adjust-color",
    "apply-adjust-transform",
    "apply-adjust-vertex",
    "rebuild-adjust-shape"
  ]
};
</script>

<style scoped>
@import "../../../styles/playground-tool-ui.css";
</style>
