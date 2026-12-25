/**
 * 内置纹理预设（public/textures 下的无缝贴图）
 * 路径: frontend/src/constants/builtinTextures.js
 */

export const CUSTOM_TEXTURE_ID = "__upload__";

/** @type {{ id: string, label: string, url: string, width: number, height: number }[]} */
export const BUILTIN_TEXTURES = [
  { id: "wood", label: "木纹", url: "/textures/wood.jpg", width: 2048, height: 1024 },
  { id: "marble", label: "大理石", url: "/textures/marble.png", width: 512, height: 512 },
  { id: "brick", label: "砖墙", url: "/textures/brick.png", width: 512, height: 512 },
  { id: "fabric", label: "织物", url: "/textures/fabric.png", width: 512, height: 512 },
  { id: "metal", label: "金属", url: "/textures/metal.png", width: 512, height: 512 },
  { id: "stone", label: "石材", url: "/textures/stone.png", width: 512, height: 512 },
  { id: "concrete", label: "混凝土", url: "/textures/concrete.png", width: 512, height: 512 },
  { id: "sand", label: "沙地", url: "/textures/sand.png", width: 512, height: 512 }
];

/** 方向预设（与 Office 线性渐变方向一致，单位：度） */
export const FILL_DIRECTION_PRESETS = [
  { id: "tl-br", label: "↘", angle: 45 },
  { id: "down", label: "↓", angle: 90 },
  { id: "tr-bl", label: "↙", angle: 135 },
  { id: "right", label: "→", angle: 0 },
  { id: "left", label: "←", angle: 180 },
  { id: "bl-tr", label: "↗", angle: 315 },
  { id: "up", label: "↑", angle: 270 },
  { id: "br-tl", label: "↖", angle: 225 }
];

/** 根据 id 查找预设纹理 URL */
export function resolveBuiltinTextureUrl(textureId) {
  return resolveBuiltinTextureMeta(textureId)?.url ?? null;
}

/** 根据 id 查找预设纹理元数据 */
export function resolveBuiltinTextureMeta(textureId) {
  if (!textureId || textureId === CUSTOM_TEXTURE_ID) {
    return null;
  }
  return BUILTIN_TEXTURES.find((t) => t.id === textureId) ?? null;
}
