<!--
  路径: frontend/src/components/playground/PlaygroundContextMenu.vue
  用途: Playground 桌面风格右键菜单
-->
<template>
  <Teleport to="body">
    <div
      v-if="visible"
      class="playground-context-menu-backdrop"
      @mousedown="onDismiss"
      @contextmenu.prevent="onDismiss"
      @keydown.esc="onDismiss"
    >
      <ul
        class="playground-context-menu"
        :style="{ left: `${x}px`, top: `${y}px` }"
        role="menu"
        @mousedown.stop
        @contextmenu.prevent.stop
      >
        <li v-for="item in items" :key="item.id" role="none">
          <button
            type="button"
            role="menuitem"
            class="playground-context-menu-item"
            :class="{ 'is-disabled': item.disabled }"
            :disabled="item.disabled"
            @click="onSelect(item)"
          >
            {{ item.label }}
          </button>
        </li>
      </ul>
    </div>
  </Teleport>
</template>

<script>
export default {
  name: "PlaygroundContextMenu",
  props: {
    visible: { type: Boolean, default: false },
    x: { type: Number, default: 0 },
    y: { type: Number, default: 0 },
    items: { type: Array, default: () => [] }
  },
  emits: ["select", "dismiss"],
  watch: {
    visible(on) {
      if (on) {
        window.addEventListener("keydown", this.onKeydown);
      } else {
        window.removeEventListener("keydown", this.onKeydown);
      }
    }
  },
  beforeUnmount() {
    window.removeEventListener("keydown", this.onKeydown);
  },
  methods: {
    onKeydown(event) {
      if (event.key === "Escape") {
        this.onDismiss();
      }
    },
    onSelect(item) {
      if (item?.disabled) {
        return;
      }
      this.$emit("select", item.id);
    },
    onDismiss() {
      this.$emit("dismiss");
    }
  }
};
</script>
