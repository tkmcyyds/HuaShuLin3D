<!--
  路径: frontend/src/components/playground/AshSelect.vue
  用途: 深色主题自定义下拉（菜单 Teleport 到 body，避免被工具面板 overflow 裁剪）
-->
<template>
  <div
    ref="root"
    class="ash-select-shell ash-select-shell--stretch"
    :class="{ 'is-open': open }"
  >
    <button
      ref="trigger"
      type="button"
      class="ash-select ash-select-trigger"
      :aria-expanded="open"
      @click="toggleOpen"
    >
      <span class="ash-select-trigger-label">{{ currentLabel }}</span>
    </button>
    <Teleport to="body">
      <Transition name="ash-select-menu">
        <ul
          v-if="open"
          ref="menu"
          class="ash-select-menu ash-select-menu--floating"
          :style="menuStyle"
          role="listbox"
        >
          <li
            v-for="opt in options"
            :key="String(opt.value)"
            class="ash-select-menu-item"
            :class="{ 'is-active': opt.value === modelValue }"
            role="option"
            :aria-selected="opt.value === modelValue"
            @click="pick(opt.value)"
          >
            {{ opt.label }}
          </li>
        </ul>
      </Transition>
    </Teleport>
  </div>
</template>

<script>
const MENU_GAP = 4;
const MENU_MAX_HEIGHT = 220;
const MENU_MIN_VISIBLE = 72;

export default {
  name: "AshSelect",
  props: {
    modelValue: { type: [String, Number], default: "" },
    options: { type: Array, default: () => [] }
  },
  emits: ["update:modelValue", "change"],
  data() {
    return {
      open: false,
      menuStyle: {}
    };
  },
  computed: {
    currentLabel() {
      const hit = this.options.find((o) => o.value === this.modelValue);
      return hit?.label ?? String(this.modelValue ?? "");
    }
  },
  watch: {
    open(isOpen) {
      if (isOpen) {
        this.$nextTick(() => {
          this.updateMenuPosition();
          requestAnimationFrame(() => {
            if (this.open) {
              this.updateMenuPosition();
            }
          });
          this.bindPositionListeners();
        });
      } else {
        this.unbindPositionListeners();
      }
    }
  },
  mounted() {
    this._onDocPointerDown = (evt) => {
      const root = this.$refs.root;
      const menu = this.$refs.menu;
      const target = evt.target;
      if (root?.contains(target) || menu?.contains(target)) {
        return;
      }
      this.open = false;
    };
    document.addEventListener("mousedown", this._onDocPointerDown);
  },
  beforeUnmount() {
    document.removeEventListener("mousedown", this._onDocPointerDown);
    this.unbindPositionListeners();
  },
  methods: {
    toggleOpen() {
      this.open = !this.open;
    },
    pick(value) {
      if (value !== this.modelValue) {
        this.$emit("update:modelValue", value);
        this.$emit("change", value);
      }
      this.open = false;
    },
    updateMenuPosition() {
      const trigger = this.$refs.trigger;
      if (!trigger) {
        return;
      }
      const rect = trigger.getBoundingClientRect();
      const menuEl = this.$refs.menu;
      const estimatedHeight = Math.min(
        MENU_MAX_HEIGHT,
        this.options.length * 36 + 8
      );
      const menuHeight = menuEl?.offsetHeight || estimatedHeight;
      const viewportH = window.innerHeight;
      const spaceBelow = viewportH - rect.bottom - MENU_GAP;
      const spaceAbove = rect.top - MENU_GAP;
      let openUp = false;
      let maxHeight = MENU_MAX_HEIGHT;

      if (spaceBelow < MENU_MIN_VISIBLE && spaceAbove > spaceBelow) {
        openUp = true;
        maxHeight = Math.min(MENU_MAX_HEIGHT, spaceAbove);
      } else {
        maxHeight = Math.min(MENU_MAX_HEIGHT, spaceBelow);
      }

      const height = Math.min(menuHeight, maxHeight);
      let top = openUp ? rect.top - MENU_GAP - height : rect.bottom + MENU_GAP;

      if (top < MENU_GAP) {
        top = MENU_GAP;
      }
      if (top + height > viewportH - MENU_GAP) {
        top = Math.max(MENU_GAP, viewportH - MENU_GAP - height);
      }

      this.menuStyle = {
        position: "fixed",
        left: `${rect.left}px`,
        top: `${top}px`,
        width: `${rect.width}px`,
        minWidth: `${rect.width}px`,
        maxHeight: `${Math.max(MENU_MIN_VISIBLE, maxHeight)}px`,
        zIndex: 10050
      };
    },
    bindPositionListeners() {
      if (this._positionBound) {
        return;
      }
      this._positionBound = true;
      this._onReposition = () => {
        if (this.open) {
          this.updateMenuPosition();
        }
      };
      window.addEventListener("resize", this._onReposition);
      window.addEventListener("scroll", this._onReposition, true);
    },
    unbindPositionListeners() {
      if (!this._positionBound) {
        return;
      }
      this._positionBound = false;
      window.removeEventListener("resize", this._onReposition);
      window.removeEventListener("scroll", this._onReposition, true);
    }
  }
};
</script>
