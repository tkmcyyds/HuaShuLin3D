/**
 * Playground 左侧工具栏分组配置
 * 路径: frontend/src/constants/playgroundToolGroups.js
 */

import { PLAYGROUND_TOOL_ICONS } from "./playgroundToolIcons.js";

const I = PLAYGROUND_TOOL_ICONS;

/** 默认工具栏分组（与 playground.vue 原 data.toolGroups 一致） */
export const DEFAULT_PLAYGROUND_TOOL_GROUPS = [
  [
    { id: "add-shape", label: "添加形状", svg: I.addShape },
    { id: "custom-draw", label: "自定义形状", svg: I.customDraw },
    { id: "delete", label: "删除", svg: I.delete },
    { id: "marquee", label: "框选", svg: I.marquee }
  ],
  [
    { id: "translate", label: "平移", svg: I.translate },
    { id: "rotate", label: "旋转", svg: I.rotate },
    { id: "scale", label: "拉伸", svg: I.scale },
    { id: "mirror", label: "镜像", svg: I.mirror },
    { id: "boolean", label: "布尔运算", svg: I.boolean },
    { id: "array-align", label: "排列", svg: I.arrayAlign }
  ],
  [{ id: "color", label: "染色", svg: I.color }],
  [{ id: "lighting", label: "光照", svg: I.lighting }]
];
