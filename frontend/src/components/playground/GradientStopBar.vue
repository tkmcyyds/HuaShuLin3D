<!--
  路径: frontend/src/components/playground/GradientStopBar.vue
  用途: Office 风格渐变光圈编辑条
-->
<template>
  <div class="gradient-stop-bar">
    <div class="gradient-stop-bar__label-row">
      <span class="ash-label">渐变光圈</span>
      <div class="gradient-stop-bar__type-angle">
        <div class="ash-select-shell ash-select-shell--compact">
          <select
            class="ash-select"
            :value="gradient.type"
            aria-label="渐变类型"
            @change="onTypeChange"
          >
            <option value="linear">线性</option>
          </select>
        </div>
        <label class="gradient-stop-bar__angle">
          <span class="gradient-stop-bar__angle-k">角度</span>
          <input
            class="gradient-stop-bar__angle-input"
            type="number"
            min="0"
            max="359"
            step="1"
            :value="gradient.angle"
            @change="onAngleChange"
          />
          <span class="gradient-stop-bar__angle-unit">°</span>
        </label>
      </div>
    </div>

    <div class="gradient-stop-bar__editor">
      <div
        ref="trackRef"
        class="gradient-stop-bar__track-wrap"
        @mousedown="onTrackMouseDown"
      >
        <div
          class="gradient-stop-bar__track"
          :style="{ background: trackBackground }"
        ></div>
        <button
          v-for="(stop, index) in sortedStops"
          :key="index"
          type="button"
          class="gradient-stop-bar__stop"
          :class="{ 'gradient-stop-bar__stop--active': index === selectedStopIndex }"
          :style="{ left: `${clampPosition(stop.position)}%` }"
          :title="`位置 ${clampPosition(stop.position)}%`"
          @mousedown.stop="onStopMouseDown(index, $event)"
          @click.stop="selectStop(index)"
        >
          <span
            class="gradient-stop-bar__stop-color"
            :style="{ backgroundColor: stop.color }"
          ></span>
        </button>
      </div>
      <div class="gradient-stop-bar__actions">
        <button
          type="button"
          class="gradient-stop-bar__action gradient-stop-bar__action--add"
          title="添加渐变光圈"
          :disabled="gradient.stops.length >= 8"
          @click="addStop"
        >
          +
        </button>
        <button
          type="button"
          class="gradient-stop-bar__action gradient-stop-bar__action--remove"
          title="删除选中光圈"
          :disabled="gradient.stops.length <= 2"
          @click="removeSelectedStop"
        >
          ×
        </button>
      </div>
    </div>

    <div v-if="activeStop" class="gradient-stop-bar__stop-fields">
      <div class="gradient-stop-bar__stop-field">
        <span class="ash-label">颜色</span>
        <div class="ash-color-field gradient-stop-bar__color-field" title="光圈颜色">
          <span
            class="ash-color-swatch"
            :style="{ backgroundColor: activeStop.color }"
            aria-hidden="true"
          ></span>
          <input
            class="ash-color-input-native"
            type="color"
            :value="activeStop.color"
            @input="onStopColorInput"
          />
          <span class="ash-color-hex">{{ formatHexDisplay(activeStop.color) }}</span>
        </div>
      </div>
      <div class="gradient-stop-bar__stop-field">
        <span class="ash-label">位置</span>
        <div class="gradient-stop-bar__position-row">
          <input
            class="gradient-stop-bar__position-input"
            type="range"
            min="0"
            max="100"
            step="1"
            :value="clampPosition(activeStop.position)"
            @input="onStopPositionInput"
          />
          <span class="gradient-stop-bar__position-val">{{ clampPosition(activeStop.position) }}%</span>
        </div>
      </div>
      <div class="gradient-stop-bar__stop-field">
        <span class="ash-label">透明度</span>
        <div class="gradient-stop-bar__position-row">
          <input
            class="gradient-stop-bar__position-input"
            type="range"
            min="0"
            max="100"
            step="1"
            :value="clampOpacity(activeStop.opacity)"
            @input="onStopOpacityInput"
          />
          <span class="gradient-stop-bar__position-val">{{ clampOpacity(activeStop.opacity) }}%</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { formatHexDisplay } from "../../utils/colorUtils.js";

export default {
  name: "GradientStopBar",
  props: {
    modelValue: { type: Object, required: true },
    selectedStopIndex: { type: Number, default: 0 }
  },
  emits: ["update:modelValue", "update:selectedStopIndex"],
  data() {
    return {
      dragState: null
    };
  },
  computed: {
    gradient() {
      return this.modelValue || { type: "linear", angle: 45, stops: [] };
    },
    sortedStops() {
      return Array.isArray(this.gradient.stops) ? this.gradient.stops : [];
    },
    activeStop() {
      const idx = this.selectedStopIndex;
      if (idx < 0 || idx >= this.sortedStops.length) {
        return null;
      }
      return this.sortedStops[idx];
    },
    trackBackground() {
      const stops = [...this.sortedStops].sort(
        (a, b) => this.clampPosition(a.position) - this.clampPosition(b.position)
      );
      if (!stops.length) {
        return "linear-gradient(90deg, #fff, #93c5fd)";
      }
      const parts = stops.map((s) => {
        const alpha = 1 - this.clampOpacity(s.opacity) / 100;
        const hex = typeof s.color === "string" ? s.color : "#ffffff";
        return `${this.toRgba(hex, alpha)} ${this.clampPosition(s.position)}%`;
      });
      return `linear-gradient(90deg, ${parts.join(", ")})`;
    }
  },
  mounted() {
    window.addEventListener("mousemove", this.onWindowMouseMove);
    window.addEventListener("mouseup", this.onWindowMouseUp);
  },
  beforeUnmount() {
    window.removeEventListener("mousemove", this.onWindowMouseMove);
    window.removeEventListener("mouseup", this.onWindowMouseUp);
  },
  methods: {
    formatHexDisplay,
    clampPosition(v) {
      const n = Number(v);
      if (!Number.isFinite(n)) {
        return 0;
      }
      return Math.max(0, Math.min(100, Math.round(n)));
    },
    clampOpacity(v) {
      const n = Number(v);
      if (!Number.isFinite(n)) {
        return 0;
      }
      return Math.max(0, Math.min(100, Math.round(n)));
    },
    toRgba(hex, alpha) {
      const raw = typeof hex === "string" && hex.startsWith("#") ? hex.slice(1) : "ffffff";
      const full =
        raw.length === 3
          ? raw
              .split("")
              .map((c) => c + c)
              .join("")
          : raw.padEnd(6, "f").slice(0, 6);
      const n = parseInt(full, 16);
      const r = (n >> 16) & 255;
      const g = (n >> 8) & 255;
      const b = n & 255;
      return `rgba(${r},${g},${b},${alpha})`;
    },
    emitGradient(next) {
      this.$emit("update:modelValue", { ...this.gradient, ...next });
    },
    emitStops(stops) {
      this.emitGradient({ stops: stops.map((s) => ({ ...s })) });
    },
    selectStop(index) {
      this.$emit("update:selectedStopIndex", index);
    },
    onTypeChange(e) {
      this.emitGradient({ type: e.target.value });
    },
    onAngleChange(e) {
      let deg = Math.round(Number(e.target.value) || 0);
      deg = ((deg % 360) + 360) % 360;
      this.emitGradient({ angle: deg });
    },
    positionFromEvent(evt) {
      const track = this.$refs.trackRef;
      if (!track) {
        return 0;
      }
      const rect = track.getBoundingClientRect();
      const ratio = (evt.clientX - rect.left) / rect.width;
      return this.clampPosition(ratio * 100);
    },
    onTrackMouseDown(evt) {
      if (evt.button !== 0) {
        return;
      }
      const pos = this.positionFromEvent(evt);
      const stops = this.sortedStops.map((s) => ({ ...s }));
      let nearest = 0;
      let minDist = Number.POSITIVE_INFINITY;
      stops.forEach((s, i) => {
        const d = Math.abs(this.clampPosition(s.position) - pos);
        if (d < minDist) {
          minDist = d;
          nearest = i;
        }
      });
      if (minDist > 8 && stops.length < 8) {
        stops.push({ position: pos, color: "#ffffff", opacity: 0 });
        stops.sort((a, b) => a.position - b.position);
        this.emitStops(stops);
        this.selectStop(stops.findIndex((s) => s.position === pos));
        this.dragState = { index: this.selectedStopIndex, mode: "move" };
      } else {
        stops[nearest].position = pos;
        this.emitStops(stops);
        this.selectStop(nearest);
        this.dragState = { index: nearest, mode: "move" };
      }
    },
    onStopMouseDown(index, evt) {
      if (evt.button !== 0) {
        return;
      }
      this.selectStop(index);
      this.dragState = { index, mode: "move" };
    },
    onWindowMouseMove(evt) {
      if (!this.dragState) {
        return;
      }
      const pos = this.positionFromEvent(evt);
      const stops = this.sortedStops.map((s) => ({ ...s }));
      const idx = this.dragState.index;
      if (idx >= 0 && idx < stops.length) {
        stops[idx].position = pos;
        this.emitStops(stops);
      }
    },
    onWindowMouseUp() {
      this.dragState = null;
    },
    addStop() {
      const stops = this.sortedStops.map((s) => ({ ...s }));
      if (stops.length >= 8) {
        return;
      }
      const pos = stops.length ? 50 : 0;
      stops.push({ position: pos, color: "#ffffff", opacity: 0 });
      stops.sort((a, b) => a.position - b.position);
      this.emitStops(stops);
      this.selectStop(stops.length - 1);
    },
    removeSelectedStop() {
      const stops = this.sortedStops.map((s) => ({ ...s }));
      if (stops.length <= 2) {
        return;
      }
      const idx = this.selectedStopIndex;
      stops.splice(idx, 1);
      this.emitStops(stops);
      this.selectStop(Math.max(0, Math.min(idx, stops.length - 1)));
    },
    onStopColorInput(evt) {
      const color = evt.target?.value;
      if (typeof color !== "string") {
        return;
      }
      const stops = this.sortedStops.map((s) => ({ ...s }));
      const idx = this.selectedStopIndex;
      if (stops[idx]) {
        stops[idx].color = color;
        this.emitStops(stops);
      }
    },
    onStopPositionInput(evt) {
      const pos = this.clampPosition(evt.target?.value);
      const stops = this.sortedStops.map((s) => ({ ...s }));
      const idx = this.selectedStopIndex;
      if (stops[idx]) {
        stops[idx].position = pos;
        this.emitStops(stops);
      }
    },
    onStopOpacityInput(evt) {
      const opacity = this.clampOpacity(evt.target?.value);
      const stops = this.sortedStops.map((s) => ({ ...s }));
      const idx = this.selectedStopIndex;
      if (stops[idx]) {
        stops[idx].opacity = opacity;
        this.emitStops(stops);
      }
    }
  }
};
</script>

<style scoped>
@import "../../styles/playground-tool-ui.css";

.gradient-stop-bar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
}

.gradient-stop-bar__label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.gradient-stop-bar__type-angle {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ash-select-shell--compact {
  min-width: 88px;
}

.ash-select-shell--compact .ash-select {
  padding-top: 7px;
  padding-bottom: 7px;
  min-height: 32px;
}

.gradient-stop-bar__angle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #94a3b8;
  font-size: 12px;
}

.gradient-stop-bar__angle-input {
  width: 52px;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(15, 23, 42, 0.85);
  color: #e2e8f0;
  font-size: 13px;
  text-align: center;
}

.gradient-stop-bar__editor {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.gradient-stop-bar__track-wrap {
  position: relative;
  flex: 1;
  min-width: 0;
  height: 28px;
  padding-bottom: 14px;
  cursor: crosshair;
}

.gradient-stop-bar__track {
  height: 18px;
  margin-top: 4px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.25);
}

.gradient-stop-bar__stop {
  position: absolute;
  top: 18px;
  transform: translateX(-50%);
  width: 14px;
  height: 14px;
  padding: 0;
  border: 2px solid #3b82f6;
  border-radius: 2px 2px 4px 4px;
  background: #f8fafc;
  cursor: grab;
  display: flex;
  align-items: center;
  justify-content: center;
}

.gradient-stop-bar__stop--active {
  border-color: #f97316;
  box-shadow: 0 0 0 1px rgba(249, 115, 22, 0.45);
  z-index: 2;
}

.gradient-stop-bar__stop-color {
  width: 8px;
  height: 8px;
  border-radius: 1px;
}

.gradient-stop-bar__actions {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex-shrink: 0;
}

.gradient-stop-bar__action {
  width: 28px;
  height: 28px;
  padding: 0;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(30, 41, 59, 0.95);
  color: #e2e8f0;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}

.gradient-stop-bar__action--add {
  color: #4ade80;
}

.gradient-stop-bar__action--remove {
  color: #f87171;
}

.gradient-stop-bar__action:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.gradient-stop-bar__stop-fields {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.gradient-stop-bar__stop-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.gradient-stop-bar__color-field {
  width: 100%;
}

.gradient-stop-bar__position-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
}

.gradient-stop-bar__position-input {
  flex: 1;
  min-width: 0;
  accent-color: #38bdf8;
}

.gradient-stop-bar__position-val {
  flex-shrink: 0;
  width: 42px;
  font-size: 12px;
  color: #cbd5e1;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

@media (max-width: 560px) {
  .gradient-stop-bar__stop-fields {
    grid-template-columns: 1fr;
  }
}
</style>
