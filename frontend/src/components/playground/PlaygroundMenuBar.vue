<!--
  路径: frontend/src/components/playground/PlaygroundMenuBar.vue
  用途: 顶部菜单栏（文件 / 编辑 / 视图 / 帮助）+ 用户胶囊菜单
-->
<template>
  <header ref="menuBarRoot" class="playground-menu-bar" aria-label="主菜单">
    <div
      v-for="menu in menus"
      :key="menu.id"
      class="playground-menu-item"
      :class="{ 'is-open': openMenuId === menu.id }"
    >
      <button
        type="button"
        class="playground-menu-btn"
        :aria-expanded="openMenuId === menu.id"
        @click.stop="toggleMenu(menu.id)"
      >
        {{ menu.label }}
      </button>
      <Transition name="playground-menu-dropdown">
        <div
          v-if="openMenuId === menu.id"
          class="playground-menu-dropdown"
          @click.stop
        >
          <div class="playground-menu-dropdown-panel" role="menu">
            <template v-for="(item, idx) in menu.items" :key="item.id || idx">
              <div v-if="item.divider" class="playground-menu-dropdown-divider" />
              <button
                v-else
                type="button"
                class="playground-menu-dropdown-item"
                :class="{ 'is-danger': item.danger, 'is-on': isToggleOn(item) }"
                role="menuitem"
                @click="onItemClick(item)"
              >
                {{ item.label }}
              </button>
            </template>
          </div>
        </div>
      </Transition>
    </div>

    <div class="playground-menu-bar-spacer" />

    <div
      class="playground-menu-user-wrap"
      :class="{ 'is-open': userMenuOpen }"
    >
      <button
        type="button"
        class="playground-menu-user-pill"
        :title="nickname"
        :aria-expanded="userMenuOpen"
        @click.stop="toggleUserMenu"
      >
        <span class="playground-menu-user-name">{{ nickname }}</span>
        <span v-if="isAdmin" class="playground-menu-admin-badge">管理员</span>
      </button>
      <Transition name="playground-menu-dropdown">
        <div v-if="userMenuOpen" class="playground-menu-user-dropdown" @click.stop>
          <div class="playground-menu-dropdown-panel playground-menu-user-panel" role="menu">
            <button
              type="button"
              class="playground-menu-dropdown-item"
              role="menuitem"
              @click="onGoHomeClick"
            >
              首页
            </button>
            <div class="playground-menu-dropdown-divider" />
            <button
              type="button"
              class="playground-menu-dropdown-item is-danger"
              role="menuitem"
              @click="onLogoutClick"
            >
              退出登录
            </button>
          </div>
        </div>
      </Transition>
    </div>
  </header>
</template>

<script>
export default {
  name: "PlaygroundMenuBar",
  props: {
    nickname: { type: String, default: "未登录" },
    isAdmin: { type: Boolean, default: false },
    canvasShowGround: { type: Boolean, default: true },
    canvasShowAxes: { type: Boolean, default: false },
    canvasShowGrid: { type: Boolean, default: false }
  },
  emits: [
    "save",
    "save-as",
    "export-as",
    "open-local",
    "open-cloud",
    "clear-scene",
    "go-home",
    "logout",
    "toggle-ground",
    "toggle-axes",
    "toggle-grid",
    "reset-camera-view",
    "show-shortcuts-help"
  ],
  data() {
    return {
      openMenuId: null,
      userMenuOpen: false,
      menus: [
        {
          id: "file",
          label: "文件",
          items: [
            { id: "save", label: "保存", event: "save" },
            { id: "save-as", label: "另存为", event: "save-as" },
            { id: "export", label: "导出为图片", event: "export-as" },
            { divider: true },
            { id: "open-local", label: "本地打开", event: "open-local" },
            { id: "open-cloud", label: "云端打开", event: "open-cloud" }
          ]
        },
        {
          id: "edit",
          label: "编辑",
          items: [{ id: "clear", label: "清屏", event: "clear-scene", danger: true }]
        },
        {
          id: "view",
          label: "视图",
          items: [
            { id: "ground", label: "初始平面", event: "toggle-ground", toggleKey: "ground" },
            { id: "axes", label: "坐标轴显示", event: "toggle-axes", toggleKey: "axes" },
            { id: "grid", label: "网格显示", event: "toggle-grid", toggleKey: "grid" },
            { divider: true },
            { id: "reset-view", label: "恢复视角", event: "reset-camera-view" }
          ]
        },
        {
          id: "help",
          label: "帮助",
          items: [
            { id: "shortcuts", label: "快捷键参考（见 shortcuts.md）", event: "show-shortcuts-help" }
          ]
        }
      ]
    };
  },
  mounted() {
    this._onDocumentPointerDown = (evt) => {
      const root = this.$refs.menuBarRoot;
      if (root && !root.contains(evt.target)) {
        this.closeAllMenus();
      }
    };
    document.addEventListener("mousedown", this._onDocumentPointerDown);
  },
  beforeUnmount() {
    document.removeEventListener("mousedown", this._onDocumentPointerDown);
  },
  methods: {
    closeAllMenus() {
      this.openMenuId = null;
      this.userMenuOpen = false;
    },
    toggleMenu(id) {
      this.userMenuOpen = false;
      this.openMenuId = this.openMenuId === id ? null : id;
    },
    toggleUserMenu() {
      this.openMenuId = null;
      this.userMenuOpen = !this.userMenuOpen;
    },
    isToggleOn(item) {
      if (!item.toggleKey) {
        return false;
      }
      if (item.toggleKey === "ground") {
        return this.canvasShowGround;
      }
      if (item.toggleKey === "axes") {
        return this.canvasShowAxes;
      }
      if (item.toggleKey === "grid") {
        return this.canvasShowGrid;
      }
      return false;
    },
    onItemClick(item) {
      if (item.event) {
        this.$emit(item.event);
      }
      // 视图菜单开关项保持展开，便于连续切换
      if (item.toggleKey) {
        return;
      }
      this.closeAllMenus();
    },
    onGoHomeClick() {
      this.closeAllMenus();
      this.$emit("go-home");
    },
    onLogoutClick() {
      this.closeAllMenus();
      this.$emit("logout");
    }
  }
};
</script>
