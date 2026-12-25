/**
 * Playground 页面数值常量
 * 路径: frontend/src/constants/playgroundConstants.js
 * 用途: 自定义绘制、显隐预览、世界坐标轴等 magic number，供 playground.vue 与相关工具模块引用
 */

/** 隐藏/显示工具激活时，已隐藏形状的半透明度（0~1） */
export const VISIBILITY_TOOL_GHOST_ALPHA = 0.38;

/** 世界坐标轴沿 ±X/±Y/±Z 的半轴长（世界单位） */
export const WORLD_AXIS_HALF_EXTENT = 500000;

/** 自定义形状：z = 0 平面上网格与吸附步长（世界 X、Y） */
export const CUSTOM_DRAW_GRID_STEP = 2;

/** 竖直方向（世界 Z）刻度与吸附步长 */
export const CUSTOM_DRAW_Z_AXIS_STEP = 1;

/** 光标附近局部平面网格半边长（格数） */
export const CUSTOM_DRAW_GRID_HALF_CELLS = 6;

/** 竖直参考射线在世界 Z 上的显示范围 */
export const CUSTOM_DRAW_Z_RAY_MIN = -0.5;
export const CUSTOM_DRAW_Z_RAY_MAX = 18;

/** 刻度短线在 X、Y 方向上的半长 */
export const CUSTOM_DRAW_TICK_HALF = 0.18;

/** 预览球直径 */
export const CUSTOM_DRAW_PREVIEW_SPHERE_DIAM = 0.22;

/** 平移工具：形状几何端点手柄球直径（世界单位基准，会随相机距离缩放） */
export const TRANSLATE_VERTEX_HANDLE_DIAM = 0.22;

/** 工作平面 z=0 上略抬高，减轻深度闪烁 */
export const CUSTOM_DRAW_PLANE_Z_EPS = 0.04;

/** 左键按下后移动超过该像素则视为拖动 */
export const CUSTOM_DRAW_CLICK_DRAG_THRESHOLD_PX = 8;

export const CUSTOM_DRAW_CLICK_DRAG_THRESHOLD_SQ =
  CUSTOM_DRAW_CLICK_DRAG_THRESHOLD_PX * CUSTOM_DRAW_CLICK_DRAG_THRESHOLD_PX;

/** 共面判定距离阈值（世界单位） */
export const CUSTOM_SOLID_COPLANAR_TOLERANCE = 0.08;

/** 布尔运算：单网格输入三角面上限（超出则抽稀） */
export const BOOLEAN_MAX_INPUT_TRIANGLES = 1800;

/** 布尔运算：输出三角面上限（超出则拒绝并提示） */
export const BOOLEAN_MAX_OUTPUT_TRIANGLES = 12000;

/** 工具细节面板：长度/距离类参数单位（与场景世界单位一致，展示为 mm） */
export const PLAYGROUND_UNIT_LENGTH = "mm";

/** 工具细节面板：角度参数单位 */
export const PLAYGROUND_UNIT_ANGLE = "°";

/** 工具细节面板：缩放倍率单位 */
export const PLAYGROUND_UNIT_SCALE = "倍";

/** 纹理/图片填充：每 50 像素对应 1mm（与场景世界单位 mm 一致） */
export const FILL_TEXTURE_PX_PER_MM = 50;

/** 镜像手柄：单平面边长（原 0.36，现为两倍便于点选） */
export const MIRROR_GIZMO_PLANE_SIZE = 0.72;

/** 镜像手柄：三平面共顶点处标记方块边长 */
export const MIRROR_GIZMO_CORNER_CUBE_SIZE = 0.156;

/** 镜像手柄布局版本（变更后自动重建旧 Gizmo） */
export const MIRROR_GIZMO_LAYOUT_VERSION = 2;

/** 轨道相机：最近距离（滚轮放大下限，避免穿过目标点） */
export const CAMERA_MIN_RADIUS = 2.5;

/** WASD 视角平移：相对参考半径下的基础速度倍率 */
export const CAMERA_KEYBOARD_PAN_SPEED_FACTOR = 5;

/** WASD 视角平移：速度按 radius/此值 等比缩放（与场景默认轨道半径一致） */
export const CAMERA_KEYBOARD_PAN_REFERENCE_RADIUS = 14;

/**
 * WASD 视角平移：拉近至半径下限时的速度比例（相对参考半径）。
 * 纯 radius/参考值 在最小半径处约为 0.18，会抵消加速倍率；此下限保证近距仍保持较快平移。
 */
export const CAMERA_KEYBOARD_PAN_MIN_RADIUS_SCALE = 0.5;

/** 中键聚焦：相机 target 平滑过渡时长（毫秒） */
export const CAMERA_FOCUS_ANIM_DURATION_MS = 500;

/** 轨道相机：场景初始化时的水平角（弧度） */
export const CAMERA_INITIAL_ALPHA = Math.PI / 4;

/** 轨道相机：场景初始化时的俯仰角（弧度） */
export const CAMERA_INITIAL_BETA = Math.PI / 3;

/** 轨道相机：场景初始化时的轨道半径 */
export const CAMERA_INITIAL_RADIUS = 14;

/** 轨道相机：场景初始化时的观察目标点 */
export const CAMERA_INITIAL_TARGET = { x: 0, y: 1, z: 0 };
