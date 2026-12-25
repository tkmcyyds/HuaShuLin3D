/**
 * 颜色十六进制与 Babylon Color3 互转
 * 路径: frontend/src/utils/colorUtils.js
 */

import { Color3 } from "@babylonjs/core";

const DEFAULT_COLOR3 = new Color3(0.39, 0.45, 0.55);

/** #RGB / #RRGGBB → Color3 */
export function hexToColor3(hex) {
  if (typeof hex !== "string" || !hex.startsWith("#")) {
    return DEFAULT_COLOR3.clone();
  }
  const raw = hex.slice(1);
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  if (full.length !== 6) {
    return DEFAULT_COLOR3.clone();
  }
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) {
    return DEFAULT_COLOR3.clone();
  }
  return new Color3(
    ((n >> 16) & 255) / 255,
    ((n >> 8) & 255) / 255,
    (n & 255) / 255
  );
}

/** Color3 → #RRGGBB */
export function color3ToHex(c) {
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const r = Math.round(clamp01(c.r) * 255);
  const g = Math.round(clamp01(c.g) * 255);
  const b = Math.round(clamp01(c.b) * 255);
  return (
    "#" +
    [r, g, b]
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("")
  );
}

/** 工具面板用：规范化 # 显示（3 位扩 6 位并大写） */
export function formatHexDisplay(raw) {
  if (typeof raw !== "string" || !raw.startsWith("#")) {
    return "#64748B";
  }
  const body = raw.slice(1);
  if (body.length === 3) {
    return (
      "#" +
      body
        .split("")
        .map((c) => c + c)
        .join("")
        .toUpperCase()
    );
  }
  if (body.length === 6) {
    return raw.toUpperCase();
  }
  return raw;
}
