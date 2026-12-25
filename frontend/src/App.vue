<template>
  <div class="route-shell">
    <router-view v-slot="{ Component, route }">
      <Transition :name="transitionName" mode="out-in">
        <component :is="Component" :key="route.fullPath" />
      </Transition>
    </router-view>
  </div>
</template>

<script setup>
import { ref, watch } from "vue";
import { useRoute } from "vue-router";

const route = useRoute();
const transitionName = ref("route-forward");
const routeLevelMap = {
  "/": 0,
  "/login": 1,
  "/playground": 1
};

watch(
  () => route.path,
  (to, from) => {
    const toLevel = routeLevelMap[to] ?? 0;
    const fromLevel = routeLevelMap[from] ?? 0;
    transitionName.value = toLevel >= fromLevel ? "route-forward" : "route-back";
  }
);
</script>

<style>
.route-shell {
  min-height: 100vh;
  overflow-x: hidden;
}

.route-forward-enter-active,
.route-forward-leave-active,
.route-back-enter-active,
.route-back-leave-active {
  transition: all 0.32s ease;
}

.route-forward-enter-from {
  opacity: 0;
  transform: translateX(42px);
}

.route-forward-leave-to {
  opacity: 0;
  transform: translateX(-42px);
}

.route-back-enter-from {
  opacity: 0;
  transform: translateX(-42px);
}

.route-back-leave-to {
  opacity: 0;
  transform: translateX(42px);
}
</style>
