<template>
  <div class="portal-page">
    <header class="navbar">
      <div class="brand">
        <span class="brand-icon" aria-hidden="true">桦</span>
        {{ siteName }}
      </div>
      <div class="nav-center">
        <button
          v-if="!currentUser"
          type="button"
          class="login-nav-btn"
          @click="goLogin"
        >
          登录
        </button>
        <div v-else class="user-panel">
          <span class="user-name">
            {{ currentUser.userName }}
            <span
              v-if="currentUser.character === 'admin'"
              class="admin-badge"
            >
              管理员
            </span>
          </span>
          <button type="button" class="login-nav-btn" @click="openLogoutDialog">退出登录</button>
        </div>
      </div>
      <nav class="nav-links">
        <button type="button" class="nav-link-btn" @click="scrollTo('showcase')">作品</button>
        <button type="button" class="nav-link-btn" @click="scrollTo('babylon')">引擎</button>
        <button type="button" class="nav-link-btn make-btn" @click="goMake">
          开始制作
        </button>
      </nav>
    </header>

    <!-- Hero -->
    <section class="portal-hero">
      <div class="portal-hero-inner">
        <div class="portal-hero-text">
          <div class="portal-hero-badge">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            Powered by Babylon.js 9
          </div>
          <h1 class="portal-hero-title">
            轻量化三维创作，<em>从一棵小树苗开始</em>
          </h1>
          <p class="portal-hero-desc">
            桦树林画布是一款面向学生与创作者的在线 3D 建模工具。无需安装专业软件，打开浏览器即可搭建场景、布尔运算、染色导出——小创意也能长成参天大树。
          </p>
        </div>
      </div>
    </section>

    <!-- 作品展示 -->
    <section id="showcase" class="portal-section portal-gallery">
      <div class="portal-section-header">
        <span class="portal-section-tag">作品展示</span>
        <h2 class="portal-section-title">在画布上诞生的三维作品</h2>
        <p class="portal-section-desc">
          从基础几何体到复杂场景，再到电影级渲染——以下实拍作品展示了桦树林画布的创作进阶之路。
        </p>
      </div>
      <div class="portal-gallery-grid">
        <article
          v-for="item in showcaseItems"
          :key="item.title"
          class="portal-gallery-card"
        >
          <img :src="item.image" :alt="item.title" />
          <div class="portal-gallery-info">
            <h3>{{ item.title }}</h3>
            <p>{{ item.desc }}</p>
            <span class="portal-gallery-tag">{{ item.tag }}</span>
          </div>
        </article>
      </div>
    </section>

    <!-- Babylon.js 特性 -->
    <section id="babylon" class="portal-section portal-babylon">
      <div class="portal-section-header">
        <span class="portal-section-tag">渲染引擎</span>
        <h2 class="portal-section-title">Babylon.js — 强大、优美、开放</h2>
        <p class="portal-section-desc">
          本项目基于 Babylon.js 构建，借助业界领先的 Web 3D 引擎，在浏览器中实现接近桌面级的实时渲染体验。
        </p>
      </div>
      <div class="portal-feature-grid">
        <div
          v-for="feat in babylonFeatures"
          :key="feat.title"
          class="portal-feature-card"
        >
          <div class="portal-feature-icon" :class="feat.iconClass">{{ feat.icon }}</div>
          <h3>{{ feat.title }}</h3>
          <p>{{ feat.desc }}</p>
        </div>
      </div>
      <p class="portal-babylon-footnote">
        了解更多请访问
        <a href="https://www.babylonjs.com/" target="_blank" rel="noopener noreferrer">
          Babylon.js 官网
        </a>
        — Powerful, Beautiful, Simple, Open
      </p>
    </section>

    <!-- 项目优势 -->
    <section class="portal-section portal-advantages">
      <div class="portal-section-header">
        <span class="portal-section-tag">为什么选择我们</span>
        <h2 class="portal-section-title">桦树林画布的核心优势</h2>
        <p class="portal-section-desc">
          专为教学与快速原型设计，把复杂的三维工作流浓缩进一个清爽的在线编辑器。
        </p>
      </div>
      <div class="portal-adv-grid">
        <div
          v-for="(adv, index) in projectAdvantages"
          :key="adv.title"
          class="portal-adv-card"
        >
          <span class="portal-adv-num">{{ String(index + 1).padStart(2, "0") }}</span>
          <div>
            <h3>{{ adv.title }}</h3>
            <p>{{ adv.desc }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- CTA -->
    <section class="portal-cta">
      <h2>准备好种下你的第一棵树了吗？</h2>
      <p>登录后即可进入三维画布，所有工具开箱即用。</p>
      <button type="button" class="portal-btn-primary" @click="goMake">
        {{ currentUser ? "进入画布" : "登录并开始制作" }}
      </button>
    </section>

    <footer class="portal-footer">
      <p>
        <strong>{{ siteName }}</strong> · 基于 Babylon.js 的在线 3D 建模平台
      </p>
    </footer>

    <!-- 退出登录二次确认 -->
    <div
      v-if="logoutDialogOpen"
      class="portal-dialog-backdrop"
      @click.self="closeLogoutDialog"
    >
      <div class="portal-dialog" role="dialog" aria-labelledby="portal-logout-title">
        <h3 id="portal-logout-title" class="portal-dialog-title">退出登录</h3>
        <p class="portal-dialog-desc">确认退出当前账号？</p>
        <div class="portal-dialog-actions">
          <button type="button" class="portal-dialog-btn" @click="closeLogoutDialog">
            取消
          </button>
          <button
            type="button"
            class="portal-dialog-btn portal-dialog-btn-danger"
            @click="confirmLogout"
          >
            确认退出
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { loadCurrentUser, clearSession } from "../session.js";
import "../styles/portal-page.css";

export default {
  name: "PortalPage",
  mounted() {
    this.currentUser = loadCurrentUser();
  },
  methods: {
    goLogin() {
      this.$router.push("/login");
    },
    goMake() {
      if (!this.currentUser) {
        this.goLogin();
        return;
      }
      this.$router.push("/playground");
    },
    openLogoutDialog() {
      this.logoutDialogOpen = true;
    },
    closeLogoutDialog() {
      this.logoutDialogOpen = false;
    },
    confirmLogout() {
      this.logoutDialogOpen = false;
      clearSession();
      this.currentUser = null;
    },
    scrollTo(id) {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  },
  data() {
    return {
      currentUser: null,
      logoutDialogOpen: false,
      siteName: "桦树林画布",
      showcaseItems: [
        {
          title: "简单几何体",
          desc: "立方体、球体、圆锥与平面等基础图元，配合材质染色与实时阴影，是三维创作的起点。",
          tag: "入门建模",
          image: "/showcase/showcase-1.png"
        },
        {
          title: "基本物体",
          desc: "加载并展示复杂曲面模型，金属质感 PBR 材质与精细光照让单个资产也能呈现出色视觉效果。",
          tag: "模型展示",
          image: "/showcase/showcase-2.png"
        },
        {
          title: "复杂场景",
          desc: "多物体组合、纹理地面与景深效果，展现场景中大量实例与真实材质的综合渲染能力。",
          tag: "场景搭建",
          image: "/showcase/showcase-3.jpg"
        },
        {
          title: "终极渲染",
          desc: "风化石材 PBR 特写，环境光遮蔽与高精度法线贴图，导出品质媲美离线渲染器。",
          tag: "高质量导出",
          image: "/showcase/showcase-4.jpg"
        }
      ],
      babylonFeatures: [
        {
          icon: "🎨",
          iconClass: "portal-feature-icon--purple",
          title: "PBR 物理渲染",
          desc: "基于物理的材质系统（PBR），真实模拟金属、粗糙度与反射，让模型在不同光照下呈现电影级质感。"
        },
        {
          icon: "⚡",
          iconClass: "portal-feature-icon--blue",
          title: "WebGPU 加速",
          desc: "Babylon.js 全面支持 WebGPU 与 WGSL 着色器，GPU 并行计算带来更流畅的实时预览与交互。"
        },
        {
          icon: "🌐",
          iconClass: "portal-feature-icon--green",
          title: "浏览器即开即用",
          desc: "无需下载安装，跨平台运行于 Chrome、Edge、Firefox 等现代浏览器，随时随地开启创作。"
        },
        {
          icon: "💡",
          iconClass: "portal-feature-icon--amber",
          title: "聚类光照系统",
          desc: "Clustered Lighting 让场景中大量光源的计算高效运行，复杂照明依然保持丝滑帧率。"
        },
        {
          icon: "📦",
          iconClass: "portal-feature-icon--rose",
          title: "glTF 生态兼容",
          desc: "原生支持 glTF / GLB 等开放标准，模型资产可在不同工具与平台间无缝流转。"
        },
        {
          icon: "🔧",
          iconClass: "portal-feature-icon--cyan",
          title: "开源且活跃",
          desc: "由微软与全球社区维护的开源引擎，持续迭代新特性，文档完善、示例丰富、社区活跃。"
        }
      ],
      projectAdvantages: [
        {
          title: "零门槛在线建模",
          desc: "打开网页即可使用完整工具栏：添加形状、自定义绘制、平移旋转缩放，无需配置本地环境。"
        },
        {
          title: "专业级布尔运算",
          desc: "内置 CSG 布尔引擎，支持并集、差集、交集，轻松实现镂空、切割与复杂组合体。"
        },
        {
          title: "丰富的材质与染色",
          desc: "纯色、渐变、纹理与图片填充一应俱全，配合光照工具实时预览材质效果。"
        },
        {
          title: "排列对齐与约束",
          desc: "阵列复制、等距分布、等尺寸约束，让重复元素与精确布局变得简单高效。"
        },
        {
          title: "高质量图片导出",
          desc: "内置 IBL 环境与三点布光，支持多档位渲染质量，一键导出 PNG 作品图。"
        },
        {
          title: "项目保存与云端同步",
          desc: "HSL 项目格式完整保存场景状态，支持本地与云端项目管理，创作成果不丢失。"
        },
        {
          title: "全局撤销与操作历史",
          desc: "完整的撤销/重做栈与操作记录，大胆尝试各种造型，随时回退到任意步骤。"
        },
        {
          title: "面向教学场景优化",
          desc: "界面简洁、中文交互、工具分组清晰，特别适合课程作业、设计入门与快速原型验证。"
        }
      ]
    };
  }
};
</script>

<style scoped>
.user-panel {
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-name {
  display: inline-flex;
  align-items: center;
}

.admin-badge {
  margin-left: 6px;
  padding: 2px 8px;
  background-color: #f1c40f;
  color: #ffffff;
  border-radius: 5px;
  font-size: 15px;
  line-height: 1.2;
}
</style>
