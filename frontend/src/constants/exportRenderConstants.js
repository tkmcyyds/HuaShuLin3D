/**
 * 导出渲染常量
 * 路径: frontend/src/constants/exportRenderConstants.js
 * 用途: 导出质量档位、IBL 环境路径、三点布光强度等，供 canvasSceneExport.js 与 playground.vue 引用
 */

/** 导出质量档位 ID */
export const EXPORT_QUALITY_STANDARD = "standard";
export const EXPORT_QUALITY_HIGH = "high";
export const EXPORT_QUALITY_ULTRA = "ultra";
export const EXPORT_QUALITY_8K = "8k";

/** 4K / 8K 长边目标像素（保持视口宽高比） */
export const EXPORT_4K_LONG_EDGE = 3840;
export const EXPORT_8K_LONG_EDGE = 7680;

/** 像素总量上限，防止 WebGL 纹理过大导致失败 */
export const EXPORT_4K_MAX_PIXELS = 3840 * 2160;
export const EXPORT_8K_MAX_PIXELS = 7680 * 4320;

export const EXPORT_QUALITY_PRESETS = [
  {
    id: EXPORT_QUALITY_STANDARD,
    label: "标清",
    scale: 1,
    msaaSamples: 1,
    shadowMapSize: 1024,
    bloomWeight: 0.22,
    bloomThreshold: 0.88,
    bloomKernel: 48,
    exposure: 1.15,
    environmentIntensity: 0.7,
    sharpenEdgeAmount: 0.15,
    useFxaa: true,
  },
  {
    id: EXPORT_QUALITY_HIGH,
    label: "高清",
    scale: 2,
    msaaSamples: 2,
    shadowMapSize: 2048,
    bloomWeight: 0.28,
    bloomThreshold: 0.9,
    bloomKernel: 56,
    exposure: 1.2,
    environmentIntensity: 0.85,
    sharpenEdgeAmount: 0.22,
    useFxaa: false,
  },
  {
    id: EXPORT_QUALITY_ULTRA,
    label: "超清",
    outputLongEdge: EXPORT_4K_LONG_EDGE,
    maxPixelCount: EXPORT_4K_MAX_PIXELS,
    msaaSamples: 4,
    shadowMapSize: 4096,
    bloomWeight: 0.3,
    bloomThreshold: 0.93,
    bloomKernel: 48,
    exposure: 1.22,
    environmentIntensity: 0.9,
    sharpenEdgeAmount: 0.35,
    useFxaa: false,
  },
  {
    id: EXPORT_QUALITY_8K,
    label: "8K",
    outputLongEdge: EXPORT_8K_LONG_EDGE,
    maxPixelCount: EXPORT_8K_MAX_PIXELS,
    msaaSamples: 4,
    shadowMapSize: 4096,
    bloomWeight: 0.32,
    bloomThreshold: 0.94,
    bloomKernel: 40,
    exposure: 1.24,
    environmentIntensity: 0.92,
    sharpenEdgeAmount: 0.42,
    useFxaa: false,
  },
];

/** 本地 IBL 环境（public/env/studio.env，离线可用） */
export const EXPORT_ENV_URL = "/env/studio.env";

/** IBL 环境 CDN 回退（本地加载失败时使用） */
export const EXPORT_ENV_CDN_URL =
  "https://assets.babylonjs.com/environments/studio.env";

/** 导出期间关闭编辑主光（由导出方向光 + 弱 IBL 接管，避免与 Hemispheric 叠加） */
export const EXPORT_MAIN_LIGHT_INTENSITY = 0;

/** 主光强度（唯一投影光源，对齐编辑态单盏 HemisphericLight） */
export const EXPORT_LIGHT_KEY_INTENSITY = 1.2;

/** 补光/轮廓光关闭：反向补光会把主光阴影洗没 */
export const EXPORT_LIGHT_FILL_INTENSITY = 0;
export const EXPORT_LIGHT_RIM_INTENSITY = 0;

/** IBL 缩放（降低全向环境光，避免阴影区被洗亮） */
export const EXPORT_ENV_INTENSITY_SCALE = 0.14;

/**
 * 阴影暗度（Babylon：0=纯黑投影，1=无阴影；越小越深）
 * @see https://doc.babylonjs.com/typedoc/classes/BABYLON.ShadowGenerator#darkness
 */
export const EXPORT_SHADOW_DARKNESS = 0.14;

/** 阴影深度偏移，减轻自阴影痤疮 */
export const EXPORT_SHADOW_BIAS = 0.00004;
export const EXPORT_SHADOW_NORMAL_BIAS = 0.02;

/** RTT 截图后 2D 色调强化（Pipeline 不进 RTT，在此补偿） */
export const EXPORT_IMAGE_TONE = {
  contrast: 1.12,
  saturation: 1.05,
  /** 相对 preset.exposure 的缩放，避免 2D 曝光把阴影抬亮 */
  exposureScale: 0.9,
  /** 超过此像素数时跳过 CPU 锐化，避免 8K 卡顿 */
  sharpenMaxPixels: 3840 * 2160,
};

/** 导出 PBR 默认 metallic / roughness（按填充类型） */
export const EXPORT_PBR_DEFAULT = {
  solid: { metallic: 0, roughness: 0.5 },
  gradient: { metallic: 0, roughness: 0.45 },
  image: { metallic: 0, roughness: 0.55 },
};

/** 内置纹理 ID → roughness（metal 的 metallic 在 exportPbrMaterial 中单独处理） */
export const EXPORT_PBR_TEXTURE_ROUGHNESS = {
  wood: 0.72,
  marble: 0.35,
  brick: 0.82,
  fabric: 0.88,
  metal: 0.35,
  stone: 0.78,
  concrete: 0.8,
  sand: 0.92,
  default: 0.75,
};

/** 导出地面 PBR 参数 */
export const EXPORT_GROUND_PBR = {
  albedo: 0.96,
  metallic: 0,
  roughness: 0.92,
};

/** 超清 / 8K 及全部档位：接触硬化阴影（边缘更清晰） */
export const EXPORT_SHADOW_CONTACT_HARDENING = {
  enabled: true,
  lightSizeUVRatio: 0.035,
  blurKernelHigh: 10,
  blurKernelDefault: 18,
};
