<!--
  路径: frontend/src/components/playground/panels/ToolDetailsColor.vue
  用途: 染色工具细节面板（填充类型、纯色/渐变/纹理/图片）
-->
<template>
  <div class="tool-details-color">
    <p v-if="!hasSelection" class="tool-hint">
      点击形状可单选并染色。
    </p>
    <template v-if="hasSelection">
      <div class="dye-fill-tabs">
        <div
          class="dye-fill-indicator"
          :class="`dye-fill-indicator--${fillType}`"
        ></div>
        <button
          v-for="opt in fillTypeOptions"
          :key="opt.id"
          type="button"
          class="dye-fill-tab"
          :class="{ 'is-active': fillType === opt.id }"
          @click="$emit('update:fillType', opt.id)"
        >
          {{ opt.label }}
        </button>
      </div>

      <!-- 纯色：颜色 + 透明度 -->
      <template v-if="fillType === 'solid'">
        <label class="ash-label" for="dye-color-input">应用到全部选中形状</label>
        <div class="dye-solid-row">
          <div class="ash-color-field dye-color-field" title="点击选择颜色">
            <span
              class="ash-color-swatch"
              :style="{ backgroundColor: dyeColor }"
              aria-hidden="true"
            ></span>
            <input
              id="dye-color-input"
              class="ash-color-input-native"
              type="color"
              :value="dyeColor"
              aria-label="染色颜色"
              @input="$emit('dye-input', $event)"
            />
            <span class="ash-color-hex">{{ dyeColorHexDisplay }}</span>
          </div>
          <div class="dye-opacity-field">
            <span class="ash-label">透明度</span>
            <div class="dye-opacity-row">
              <input
                class="dye-opacity-slider"
                type="range"
                min="0"
                max="100"
                step="1"
                :value="fillOpacity"
                @input="onOpacityInput"
              />
              <span class="dye-opacity-val">{{ fillOpacity }}%</span>
            </div>
          </div>
        </div>
      </template>

      <!-- 渐变 -->
      <template v-else-if="fillType === 'gradient'">
        <GradientStopBar
          :model-value="gradient"
          :selected-stop-index="gradientStopIndex"
          @update:model-value="$emit('update:gradient', $event)"
          @update:selected-stop-index="$emit('update:gradientStopIndex', $event)"
        />
      </template>

      <!-- 纹理 -->
      <template v-else-if="fillType === 'texture'">
        <div class="dye-texture-panel">
          <span class="ash-label">纹理</span>
          <div class="dye-texture-grid">
            <button
              v-for="tex in builtinTextures"
              :key="tex.id"
              type="button"
              class="dye-texture-item"
              :class="{ 'dye-texture-item--active': textureId === tex.id }"
              :title="tex.label"
              @click="$emit('update:textureId', tex.id)"
            >
              <img :src="tex.url" :alt="tex.label" loading="lazy" />
              <span class="dye-texture-item-label">{{ tex.label }}</span>
            </button>
            <button
              type="button"
              class="dye-texture-item dye-texture-item--upload"
              :class="{ 'dye-texture-item--active': textureId === customTextureId }"
              title="上传纹理"
              @click="triggerTextureUpload"
            >
              <span class="dye-texture-upload-icon">+</span>
              <span class="dye-texture-item-label">上传纹理</span>
            </button>
          </div>
          <input
            ref="textureFileInput"
            type="file"
            accept="image/*"
            class="dye-hidden-file"
            @change="onTextureFileChange"
          />
        </div>
        <div class="dye-direction-opacity-row">
          <FillDirectionField
            class="dye-direction-opacity-row__direction"
            :model-value="fillAngle"
            @update:model-value="$emit('update:fillAngle', $event)"
          />
          <div class="dye-opacity-field dye-opacity-field--inline">
            <span class="ash-label">透明度</span>
            <div class="dye-opacity-row">
              <input
                class="dye-opacity-slider"
                type="range"
                min="0"
                max="100"
                step="1"
                :value="fillOpacity"
                @input="onOpacityInput"
              />
              <span class="dye-opacity-val">{{ fillOpacity }}%</span>
            </div>
          </div>
        </div>
      </template>

      <!-- 图片 -->
      <template v-else-if="fillType === 'image'">
        <div class="dye-image-panel">
          <button type="button" class="btn secondary dye-image-upload-btn" @click="triggerImageUpload">
            上传图片
          </button>
          <div v-if="imagePreviewUrl" class="dye-image-preview">
            <img :src="imagePreviewUrl" alt="填充图片预览" />
          </div>
          <input
            ref="imageFileInput"
            type="file"
            accept="image/*"
            class="dye-hidden-file"
            @change="onImageFileChange"
          />
        </div>
        <div class="dye-direction-opacity-row">
          <FillDirectionField
            class="dye-direction-opacity-row__direction"
            :model-value="fillAngle"
            @update:model-value="$emit('update:fillAngle', $event)"
          />
          <div class="dye-opacity-field dye-opacity-field--inline">
            <span class="ash-label">透明度</span>
            <div class="dye-opacity-row">
              <input
                class="dye-opacity-slider"
                type="range"
                min="0"
                max="100"
                step="1"
                :value="fillOpacity"
                @input="onOpacityInput"
              />
              <span class="dye-opacity-val">{{ fillOpacity }}%</span>
            </div>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>

<script>
import GradientStopBar from "../GradientStopBar.vue";
import FillDirectionField from "../FillDirectionField.vue";
import { FILL_TYPE_OPTIONS } from "../../../constants/shapeFillTypes.js";
import { BUILTIN_TEXTURES, CUSTOM_TEXTURE_ID } from "../../../constants/builtinTextures.js";

export default {
  name: "ToolDetailsColor",
  components: { GradientStopBar, FillDirectionField },
  props: {
    hasSelection: { type: Boolean, required: true },
    fillType: { type: String, required: true },
    fillOpacity: { type: Number, default: 0 },
    fillAngle: { type: Number, default: 0 },
    dyeColor: { type: String, required: true },
    dyeColorHexDisplay: { type: String, required: true },
    gradient: { type: Object, required: true },
    gradientStopIndex: { type: Number, default: 0 },
    textureId: { type: String, default: "wood" },
    imagePreviewUrl: { type: String, default: "" }
  },
  emits: [
    "update:fillType",
    "update:fillOpacity",
    "update:gradient",
    "update:gradientStopIndex",
    "update:textureId",
    "update:fillAngle",
    "dye-input",
    "texture-upload",
    "image-upload"
  ],
  data() {
    return {
      fillTypeOptions: FILL_TYPE_OPTIONS,
      builtinTextures: BUILTIN_TEXTURES,
      customTextureId: CUSTOM_TEXTURE_ID
    };
  },
  methods: {
    onOpacityInput(evt) {
      const v = Math.max(0, Math.min(100, Math.round(Number(evt.target?.value) || 0)));
      this.$emit("update:fillOpacity", v);
    },
    triggerTextureUpload() {
      this.$refs.textureFileInput?.click();
    },
    triggerImageUpload() {
      this.$refs.imageFileInput?.click();
    },
    onTextureFileChange(evt) {
      const file = evt.target?.files?.[0];
      if (!file) {
        return;
      }
      this.$emit("texture-upload", file);
      evt.target.value = "";
    },
    onImageFileChange(evt) {
      const file = evt.target?.files?.[0];
      if (!file) {
        return;
      }
      this.$emit("image-upload", file);
      evt.target.value = "";
    }
  }
};
</script>

<style scoped>
@import "../../../styles/playground-tool-ui.css";

.dye-fill-tabs {
  position: relative;
  display: flex;
  width: 100%;
  border: 1px solid rgba(56, 189, 248, 0.22);
  border-radius: 8px;
  overflow: clip;
  flex-shrink: 0;
  background: rgba(30, 41, 59, 0.55);
}

.dye-fill-indicator {
  position: absolute;
  top: 3px;
  left: 3px;
  width: calc(25% - 4px);
  height: calc(100% - 6px);
  border-radius: 6px;
  background: #38bdf8;
  transition: transform 0.28s ease;
  pointer-events: none;
}

.dye-fill-indicator--gradient {
  transform: translateX(100%);
}

.dye-fill-indicator--texture {
  transform: translateX(200%);
}

.dye-fill-indicator--image {
  transform: translateX(300%);
}

.dye-fill-tab {
  position: relative;
  z-index: 1;
  flex: 1;
  padding: 6px 4px;
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 11px;
  cursor: pointer;
  transition: color 0.28s ease;
  white-space: nowrap;
}

.dye-fill-tab:hover {
  color: #cbd5e1;
}

.dye-fill-tab.is-active {
  color: #ffffff;
  font-weight: 600;
}

.dye-solid-row {
  display: grid;
  grid-template-columns: minmax(160px, 1fr) minmax(140px, 0.85fr);
  gap: 12px;
  align-items: end;
  width: 100%;
}

.dye-color-field {
  width: 100%;
}

.dye-opacity-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.dye-opacity-field--inline {
  flex: 0 0 188px;
  width: 188px;
  max-width: 188px;
}

.dye-direction-opacity-row {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  width: 100%;
  min-width: 0;
}

.dye-direction-opacity-row__direction {
  flex: 1;
  min-width: 0;
}

.dye-direction-opacity-row :deep(.fill-direction-field) {
  width: 100%;
}

.dye-direction-opacity-row :deep(.fill-direction-row) {
  flex-wrap: nowrap;
  gap: 6px;
}

.dye-direction-opacity-row :deep(.fill-direction-presets) {
  grid-template-columns: repeat(8, 24px);
  gap: 2px;
}

.dye-direction-opacity-row :deep(.fill-direction-preset) {
  width: 24px;
  height: 24px;
  font-size: 12px;
}

.dye-direction-opacity-row :deep(.fill-direction-angle-input) {
  width: 44px;
  padding: 4px 6px;
}

.dye-opacity-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 0 4px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: linear-gradient(
    165deg,
    rgba(30, 41, 59, 0.88) 0%,
    rgba(15, 23, 42, 0.78) 100%
  );
}

.dye-opacity-slider {
  flex: 1;
  min-width: 0;
  accent-color: #38bdf8;
}

.dye-opacity-val {
  flex-shrink: 0;
  width: 42px;
  font-size: 12px;
  color: #cbd5e1;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.dye-texture-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.dye-texture-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.dye-texture-item {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 4px;
  padding: 4px;
  border-radius: 8px;
  border: 2px solid rgba(255, 255, 255, 0.1);
  background: rgba(15, 23, 42, 0.6);
  cursor: pointer;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.dye-texture-item img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: 4px;
  display: block;
}

.dye-texture-item--active {
  border-color: #38bdf8;
  box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.25);
}

.dye-texture-item-label {
  font-size: 11px;
  color: #94a3b8;
  text-align: center;
  line-height: 1.2;
}

.dye-texture-item--upload {
  justify-content: center;
  min-height: 72px;
}

.dye-texture-upload-icon {
  font-size: 28px;
  line-height: 1;
  color: #4ade80;
  align-self: center;
}

.dye-hidden-file {
  display: none;
}

.dye-image-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: flex-start;
}

.dye-image-upload-btn {
  min-height: 34px;
}

.dye-image-preview {
  max-width: 200px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.dye-image-preview img {
  display: block;
  width: 100%;
  height: auto;
}

@media (max-width: 560px) {
  .dye-solid-row {
    grid-template-columns: 1fr;
  }

  .dye-texture-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dye-direction-opacity-row {
    flex-direction: column;
    align-items: stretch;
  }

  .dye-opacity-field--inline {
    flex: 1 1 auto;
    width: 100%;
    max-width: none;
  }
}
</style>
