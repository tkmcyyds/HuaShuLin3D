# 桦树林 3D（HuaShuLin3D）

面向学生与创作者的 **轻量化在线 3D 建模网站**。无需安装专业软件，在浏览器中即可完成场景搭建、布尔运算、材质染色与高质量图片导出，并支持本地与云端项目保存。

> **许可说明**：本仓库仅允许下载、查看与学习。禁止二次开发、修改衍生、再分发与商业使用。详见 [LICENSE](./LICENSE)。

> **资源说明**：超过 1MB 的图片和视频未包含在本仓库中。

---

## 项目概述

**桦树林画布** 是 Web 实训课程期末项目，采用前后端分离架构：

| 层级 | 技术 | 说明 |
|------|------|------|
| 前端 | Vue 3 + Vite + Babylon.js 9 | 门户首页、登录注册、3D 编辑器 Playground |
| 后端 | Spring Boot 4 + JDBC + MySQL | 用户认证（JWT）、云端项目管理 |
| 渲染 | Babylon.js | 浏览器内实时 3D 渲染与导出 |

主要页面路由：

| 路径 | 页面 | 说明 |
|------|------|------|
| `/` | 门户首页 | 作品展示、引擎介绍、入口导航 |
| `/login` | 登录 / 注册 | 验证码、JWT 会话 |
| `/playground` | 3D 编辑器 | 核心建模工作区 |

---

## 主要功能

### 3D 建模（Playground）

- **基础几何体**：立方体、棱台、球体、圆柱、圆锥、圆台、椭球、多面体（四面体 / 八面体 / 十二面体 / 二十面体）
- **自定义形状**：折线绘制并拉伸为自定义实体
- **变换工具**：平移、旋转、拉伸、镜像
- **布尔运算**：并集、差集、交集（CSG）
- **排列对齐**：阵列与对齐布局
- **材质与染色**：纯色、渐变、内置纹理、自定义图片
- **光照**：场景光照调节
- **选择与编辑**：框选、删除、属性面板、场景大纲
- **撤销 / 重做**：全局历史栈

### 项目管理

- **本地保存 / 打开**：`.hsl` 项目包（ZIP 格式，内含 `project.hsl` 与 `assets/` 资源）
- **云端保存 / 打开**：登录后将项目上传至服务端，由后端写入配置的本地目录（模拟云端存储）
- **导出为图片**：按当前视角导出高质量渲染图（含 IBL、三点布光与阴影）

### 用户系统

- 注册、登录、图形验证码
- JWT 令牌（默认 7 天有效）
- 开发环境可自动创建测试管理员账户（用户名 / 密码均为 `1`）

---

## 项目结构

```
HuaShuLin3D/
├── frontend/                 # Vue 3 前端
│   ├── src/
│   │   ├── views/            # 页面：PortalPage、Login、playground
│   │   ├── components/       # Playground 子组件
│   │   ├── composables/      # 场景、工具、Gizmo 等组合式逻辑
│   │   ├── utils/            # 项目文件、导出、布尔运算等工具
│   │   ├── api/              # 后端 API 封装
│   │   └── router/           # 路由配置
│   └── vite.config.ts        # 开发代理：/api → 8086
├── src/main/java/            # Spring Boot 后端
│   └── com/wms/huashulin3d/
│       ├── auth/             # 认证、验证码、JWT
│       └── projects/         # 云端项目管理
├── src/main/resources/
│   └── application.properties
├── pom.xml
├── shortcuts.md              # 快捷键参考
└── README.md                 # 本文档
```

---

## 环境要求

| 依赖 | 版本建议 |
|------|----------|
| JDK | 17+ |
| Maven | 3.8+ |
| Node.js | 18+（推荐 LTS） |
| MySQL | 8.x |

---

## 快速开始

### 1. 准备数据库

创建数据库（名称需与配置一致，默认为 `3dhuashulin`）：

```sql
CREATE DATABASE IF NOT EXISTS `3dhuashulin`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `3dhuashulin`;

CREATE TABLE IF NOT EXISTS `user` (
  `user_name`   VARCHAR(100) NOT NULL,
  `user_id`     VARCHAR(50)  NOT NULL PRIMARY KEY,
  `password`    VARCHAR(255) NOT NULL,
  `create_date` DATETIME     DEFAULT CURRENT_TIMESTAMP,
  `character`   VARCHAR(20)  DEFAULT 'user'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `projects` (
  `projects_id`   VARCHAR(36)  NOT NULL PRIMARY KEY,
  `projects_name` VARCHAR(200) NOT NULL,
  `path`          VARCHAR(500) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### 2. 配置后端

编辑 `src/main/resources/application.properties`，至少修改以下项：

```properties
# 数据库连接
spring.datasource.url=jdbc:mysql://localhost:3306/3dhuashulin?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Shanghai&characterEncoding=utf8
spring.datasource.username=你的用户名
spring.datasource.password=你的密码

# 生产环境务必更换 JWT 密钥（至少 32 字节）
auth.jwt.secret=请替换为足够长的随机字符串

# 云端项目存储目录（本地模拟）
app.cloud-project-root=./hslproject

# 生产环境建议关闭测试账户自动创建
app.seed-test-account=false
```

### 3. 启动后端

在项目根目录执行：

```bash
mvn spring-boot:run
```

后端默认监听 **8086** 端口。

### 4. 启动前端

```bash
cd frontend
npm install
npm run dev
```

前端开发服务器默认运行在 **http://localhost:8085**，并通过 Vite 代理将 `/api` 请求转发至后端。

### 5. 访问应用

1. 打开浏览器访问 `http://localhost:8085`
2. 在首页点击「开始制作」或「登录」进入账户系统
3. 登录成功后进入 `/playground` 开始建模

**开发测试账户**（当 `app.seed-test-account=true` 且库中不存在该用户时自动创建）：

- 用户名：`1`
- 密码：`1`
- 角色：管理员

---

## 使用说明

### 门户首页

- 浏览作品展示与 Babylon.js 引擎介绍
- 点击「开始制作」：已登录则直接进入编辑器，未登录则跳转登录页

### 登录与注册

- 支持登录 / 注册 Tab 切换
- 注册需填写昵称、用户名（3–50 字符）、密码（6–50 字符）并完成验证码
- 登录成功后令牌保存在浏览器本地，用于后续 API 请求

### 3D 编辑器

#### 菜单栏（文件 / 编辑 / 视图 / 帮助）

| 菜单项 | 功能 |
|--------|------|
| 保存 | 覆盖当前已打开的项目文件 |
| 另存为 | 选择路径保存新的 `.hsl` 项目包 |
| 导出为图片 | 按当前相机视角导出渲染图 |
| 本地打开 | 从本机选择 `.hsl` / `.zip` 项目包 |
| 云端打开 | 从云端项目列表下载并打开 |
| 清屏 | 清空当前场景（不可撤销，请谨慎） |
| 初始平面 / 坐标轴 / 网格 | 切换辅助显示 |
| 恢复视角 | 重置相机到默认视角 |

#### 左侧工具栏

1. **形状与选择**：添加形状、自定义形状、删除、框选
2. **变换与运算**：平移、旋转、拉伸、镜像、布尔运算、排列
3. **外观与光照**：染色、光照

选中对象后，右侧属性面板可调整尺寸、颜色、填充方式等参数；场景大纲可查看层级结构。

#### 常用快捷键

| 快捷键 | 功能 |
|--------|------|
| `W` / `A` / `S` / `D` | 相机前后左右平移 |
| `Delete` | 删除选中形状 |
| `Ctrl+A` | 全选 |
| `Ctrl+C` / `Ctrl+X` / `Ctrl+V` | 复制 / 剪切 / 粘贴 |
| `Ctrl+Z` / `Ctrl+Y` | 撤销 / 重做 |
| `Ctrl+S` | 保存 |
| `Ctrl+Alt+S` | 另存为 |

完整快捷键列表见 [shortcuts.md](./shortcuts.md)。

### 项目文件格式（.hsl）

项目以 ZIP 包形式保存，内部结构示例：

```
my-project.hsl（实为 zip）
├── project.hsl          # JSON 主文档（格式标识：HuaShuLin3D，版本 1）
└── assets/              # 用户上传的纹理、图片等资源
    ├── texture-0.png
    └── ...
```

---

## API 概览

### 认证 `/api/auth`

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/login` | 登录 |
| POST | `/register` | 注册 |
| GET | `/captcha` | 获取验证码 |
| GET | `/captcha/refresh` | 刷新验证码 |
| POST | `/captcha/verify` | 校验验证码 |
| GET | `/session` | 校验 JWT 并返回当前用户（需 `Authorization: Bearer <token>`） |
| GET | `/user?userId=` | 按用户名查询用户信息 |

### 云端项目 `/api/projects`

所有接口需携带 JWT。

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/` | 列出云端项目 |
| POST | `/` | 新建项目（multipart：`projectsName` + `file`） |
| PUT | `/{projectsId}/file` | 覆盖项目 zip |
| GET | `/{projectsId}/file` | 下载项目 zip |

上传大小限制默认 **200MB**（可在 `application.properties` 中调整）。

---

## 构建与部署

### 前端生产构建

```bash
cd frontend
npm run build
```

产物输出至 `frontend/dist/`。若需由 Spring Boot 统一托管静态资源，可将 `dist` 内容复制到 `src/main/resources/static/` 并调整后端静态资源配置（当前仓库未内置该集成，开发期前后端分别启动即可）。

### 后端打包

```bash
mvn clean package -DskipTests
java -jar target/HuaShuLin3D-0.0.1-SNAPSHOT.jar
```

---

## 配置项说明

| 配置键 | 默认值 | 说明 |
|--------|--------|------|
| `server.port` | `8086` | 后端端口 |
| `auth.jwt.secret` | （见配置文件） | JWT 签名密钥，生产环境必须更换 |
| `auth.jwt.expiration-days` | `7` | 令牌有效期（天） |
| `app.seed-test-account` | `true` | 是否自动创建测试账户 |
| `app.cloud-project-root` | （见配置文件） | 云端项目 zip 存储目录 |
| `spring.servlet.multipart.max-file-size` | `200MB` | 单文件上传上限 |

---

## 相关文档

- [shortcuts.md](./shortcuts.md) — Playground 快捷键完整参考
- [LICENSE](./LICENSE) — 仅允许下载、查看与学习的许可协议
