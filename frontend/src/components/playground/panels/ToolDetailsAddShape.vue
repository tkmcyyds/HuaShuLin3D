<!--
  路径: frontend/src/components/playground/panels/ToolDetailsAddShape.vue
  用途: 添加形状工具细节面板
-->
<template>
<div class="tool-details-add-shape">
            <div class="add-shape-row add-shape-kind-color ash-appear-row">
              <div class="add-shape-col-half ash-field">
                <label class="ash-label" for="ash-shape-kind">形状类型</label>
                <div class="ash-select-shell">
                  <select
                    id="ash-shape-kind"
                    v-model="shapeForm.kind"
                    class="ash-select"
                  >
                    <option value="cube">立方体</option>
                    <option value="prismFrustum">棱台</option>
                    <option value="sphere">球体</option>
                    <option value="cylinder">圆柱</option>
                    <option value="cone">圆锥</option>
                    <option value="frustum">圆台</option>
                    <option value="ellipsoid">椭球</option>
                    <option value="polyhedron">多面体</option>
                  </select>
                </div>
              </div>
              <div class="add-shape-col-half ash-field">
                <label class="ash-label">颜色</label>
                <div class="ash-color-field" title="点击选择颜色">
                  <span
                    class="ash-color-swatch"
                    :style="{ backgroundColor: shapeForm.color }"
                    aria-hidden="true"
                  ></span>
                  <input
                    v-model="shapeForm.color"
                    class="ash-color-input-native"
                    type="color"
                    aria-label="形状颜色"
                  />
                  <span class="ash-color-hex">{{ addShapeColorHexDisplay }}</span>
                </div>
              </div>
            </div>

            <transition name="ash-kind" mode="out-in">
              <div :key="shapeForm.kind" class="ash-kind-panel">
                <div
                  v-if="shapeForm.kind === 'cube'"
                  class="add-shape-dim-row ash-grid add-shape-dim-row--3"
                >
                  <AshNumField
                    v-model.number="shapeForm.boxW"
                    prefix="L"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="长"
                  />
                  <AshNumField
                    v-model.number="shapeForm.boxH"
                    prefix="W"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="宽"
                  />
                  <AshNumField
                    v-model.number="shapeForm.boxD"
                    prefix="H"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="高"
                  />
                </div>

                <div
                  v-else-if="shapeForm.kind === 'prismFrustum'"
                  class="add-shape-dim-row ash-grid add-shape-dim-row--4"
                >
                  <AshNumField
                    v-model.number="shapeForm.prismSides"
                    prefix="N"
                    :step="1"
                    :min="3"
                    title="棱数"
                  />
                  <AshNumField
                    v-model.number="shapeForm.prismBottomSize"
                    prefix="Sb"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="下底尺寸"
                  />
                  <AshNumField
                    v-model.number="shapeForm.prismTopSize"
                    prefix="St"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="上底尺寸"
                  />
                  <AshNumField
                    v-model.number="shapeForm.prismHeight"
                    prefix="H"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="高度"
                  />
                </div>

                <div
                  v-else-if="shapeForm.kind === 'sphere'"
                  class="add-shape-dim-row ash-grid add-shape-dim-row--1"
                >
                  <AshNumField
                    v-model.number="shapeForm.sphereRadius"
                    prefix="R"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="半径"
                  />
                </div>

                <div
                  v-else-if="shapeForm.kind === 'cylinder'"
                  class="add-shape-dim-row ash-grid add-shape-dim-row--2"
                >
                  <AshNumField
                    v-model.number="shapeForm.cylRadius"
                    prefix="R"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="半径"
                  />
                  <AshNumField
                    v-model.number="shapeForm.cylHeight"
                    prefix="H"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="高度"
                  />
                </div>

                <div
                  v-else-if="shapeForm.kind === 'cone'"
                  class="add-shape-dim-row ash-grid add-shape-dim-row--2"
                >
                  <AshNumField
                    v-model.number="shapeForm.coneRadius"
                    prefix="R"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="底面半径"
                  />
                  <AshNumField
                    v-model.number="shapeForm.coneHeight"
                    prefix="H"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="高度"
                  />
                </div>

                <div
                  v-else-if="shapeForm.kind === 'frustum'"
                  class="add-shape-dim-row ash-grid add-shape-dim-row--3"
                >
                  <AshNumField
                    v-model.number="shapeForm.frustumRadiusBottom"
                    prefix="Rb"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="下底半径"
                  />
                  <AshNumField
                    v-model.number="shapeForm.frustumRadiusTop"
                    prefix="Rt"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="上底半径"
                  />
                  <AshNumField
                    v-model.number="shapeForm.frustumHeight"
                    prefix="H"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="高度"
                  />
                </div>

                <div
                  v-else-if="shapeForm.kind === 'ellipsoid'"
                  class="add-shape-dim-row ash-grid add-shape-dim-row--3"
                >
                  <AshNumField
                    v-model.number="shapeForm.ellipsoidRx"
                    prefix="Rx"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="X 轴半径"
                  />
                  <AshNumField
                    v-model.number="shapeForm.ellipsoidRy"
                    prefix="Ry"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="Y 轴半径"
                  />
                  <AshNumField
                    v-model.number="shapeForm.ellipsoidRz"
                    prefix="Rz"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="Z 轴半径"
                  />
                </div>

                <div v-else class="add-shape-dim-row ash-grid add-shape-poly-dim-row">
                  <div class="ash-select-shell ash-select-shell--stretch">
                    <select
                      v-model.number="shapeForm.polyType"
                      class="ash-select"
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
                  <AshNumField
                    v-model.number="shapeForm.polySize"
                    prefix="S"
                    unit="length"
                    :step="0.1"
                    :min="0.01"
                    title="尺寸"
                  />
                </div>
              </div>
            </transition>

            <div
              v-if="!shapePlacementMode"
              class="add-shape-pos-row ash-grid add-shape-dim-row--3"
            >
              <AshNumField
                v-model.number="shapeForm.posX"
                prefix="X"
                unit="length"
                :step="0.1"
                title="X"
              />
              <AshNumField
                v-model.number="shapeForm.posY"
                prefix="Y"
                unit="length"
                :step="0.1"
                title="Y"
              />
              <AshNumField
                v-model.number="shapeForm.posZ"
                prefix="Z"
                unit="length"
                :step="0.1"
                title="Z"
              />
            </div>

            <div class="add-shape-actions-row ash-actions-row">
              <label class="tool-toggle add-shape-placement-toggle">
                <input v-model="placementMode" type="checkbox" />
                放置模式
              </label>
              <button
                v-if="!shapePlacementMode"
                type="button"
                class="btn primary btn-place"
                @click="$emit('confirm-shape')"
              >
                放置
              </button>
            </div>
            <p v-if="shapePlacementMode" class="tool-hint tool-hint-placement">
              在世界坐标 z = 0 的平面上取格点：左键先定放置点的 x、y；再沿过该点的
              世界 Z 方向取 z，并在该点生成形状。
            </p>
            <p v-if="shapePlacementMode && addShapePlacementPhaseHint" class="tool-hint">
              {{ addShapePlacementPhaseHint }}
            </p>
            </div>
</template>

<script>
import AshNumField from "../AshNumField.vue";

export default {
  name: "ToolDetailsAddShape",
  components: { AshNumField },
  props: {
    shapeForm: { type: Object, required: true },
    shapePlacementMode: Boolean,
    addShapePlacementPhaseHint: { type: String, default: "" },
    addShapeColorHexDisplay: String,
    polyhedronOptions: { type: Array, required: true }
  },
  emits: ["update:shapePlacementMode", "confirm-shape"],
  computed: {
    placementMode: {
      get() {
        return this.shapePlacementMode;
      },
      set(v) {
        this.$emit("update:shapePlacementMode", v);
      }
    }
  }
};
</script>

<style scoped>
@import "../../../styles/playground-tool-ui.css";
</style>
