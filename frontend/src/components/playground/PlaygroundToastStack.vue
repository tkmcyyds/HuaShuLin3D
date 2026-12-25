<!--
  路径: frontend/src/components/playground/PlaygroundToastStack.vue
  用途: 画布顶部操作反馈轻提示
-->
<template>
  <Teleport to="body">
    <div class="playground-toast-stack" aria-live="polite">
      <TransitionGroup name="playground-toast">
        <div
          v-for="item in items"
          :key="item.id"
          class="playground-toast"
          :class="`playground-toast--${item.type}`"
        >
          {{ item.message }}
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script>
export default {
  name: "PlaygroundToastStack",
  props: {
    items: { type: Array, default: () => [] }
  }
};
</script>
