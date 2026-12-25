import { createRouter, createWebHistory } from "vue-router";
import PortalPage from "../views/PortalPage.vue";
import LoginPage from "../views/Login.vue";
import PlaygroundPage from "../views/playground.vue";

const routes = [
  {
    path: "/",
    name: "portal",
    component: PortalPage
  },
  {
    path: "/login",
    name: "login",
    component: LoginPage
  },
  {
    path: "/playground",
    name: "playground",
    component: PlaygroundPage
  }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

export default router;
