/**
 * 形状填充类型常量与默认值
 * 路径: frontend/src/constants/shapeFillTypes.js
 */

export const FILL_TYPE_SOLID = "solid";
export const FILL_TYPE_GRADIENT = "gradient";
export const FILL_TYPE_TEXTURE = "texture";
export const FILL_TYPE_IMAGE = "image";

export const FILL_TYPE_OPTIONS = [
  { id: FILL_TYPE_SOLID, label: "纯色填充" },
  { id: FILL_TYPE_GRADIENT, label: "渐变" },
  { id: FILL_TYPE_TEXTURE, label: "纹理" },
  { id: FILL_TYPE_IMAGE, label: "图片" }
];

/** 规范化填充类型，未知值回退为纯色 */
export function normalizeFillType(value) {
  if (
    value === FILL_TYPE_GRADIENT ||
    value === FILL_TYPE_TEXTURE ||
    value === FILL_TYPE_IMAGE
  ) {
    return value;
  }
  return FILL_TYPE_SOLID;
}

/** 默认渐变配置（线性 45°，白到浅蓝） */
export function createDefaultGradientSpec() {
  return {
    type: "linear",
    angle: 45,
    stops: [
      { position: 0, color: "#ffffff", opacity: 0 },
      { position: 100, color: "#93c5fd", opacity: 0 }
    ]
  };
}

/** 默认填充透明度（0 = 完全不透明） */
export const DEFAULT_FILL_OPACITY = 0;

/** 默认纹理/图片方向（度，0 = 向右） */
export const DEFAULT_FILL_ANGLE = 0;

/** 规范化 0–359 方向角 */
export function normalizeFillAngle(value) {
  const n = Math.round(Number(value) || 0);
  return ((n % 360) + 360) % 360;
}
