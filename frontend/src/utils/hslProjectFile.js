/**
 * HuaShuLin 项目文件（.hsl + .zip）序列化与解析
 * 路径: frontend/src/utils/hslProjectFile.js
 */

import JSZip from "jszip";
import { CUSTOM_TEXTURE_ID } from "../constants/builtinTextures.js";
import { deepCloneJson } from "./playgroundGlobalHistory.js";

/** 项目文件格式标识 */
export const HSL_FORMAT_ID = "HuaShuLin3D";
export const HSL_FORMAT_VERSION = 1;
/** zip 内主文档文件名（作为格式标志） */
export const HSL_MAIN_FILENAME = "project.hsl";
/** zip 内用户上传资源目录 */
export const HSL_ASSETS_DIR = "assets/";

const MIME_EXT_MAP = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/bmp": "bmp"
};

/** 判断是否为内嵌 data URL */
function isDataUrl(value) {
  return typeof value === "string" && value.startsWith("data:");
}

/** 从 data URL 解析二进制与扩展名 */
function parseDataUrl(dataUrl) {
  const comma = dataUrl.indexOf(",");
  if (comma < 0) {
    throw new Error("无效的 data URL");
  }
  const header = dataUrl.slice(0, comma);
  const base64 = dataUrl.slice(comma + 1);
  const mimeMatch = header.match(/data:([^;]+)/i);
  const mime = mimeMatch ? mimeMatch[1].toLowerCase() : "application/octet-stream";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const ext = MIME_EXT_MAP[mime] || "bin";
  return { bytes, mime, ext };
}

/** 在 zip 中查找 .hsl 主文档（优先 project.hsl） */
function findHslEntry(zip) {
  const entries = [];
  zip.forEach((relativePath, file) => {
    if (!file.dir && relativePath.toLowerCase().endsWith(".hsl")) {
      entries.push({ path: relativePath, file });
    }
  });
  if (!entries.length) {
    return null;
  }
  const preferred = entries.find((e) => e.path === HSL_MAIN_FILENAME || e.path.endsWith(`/${HSL_MAIN_FILENAME}`));
  return preferred || entries[0];
}

/**
 * 从形状列表中提取用户上传纹理/图片，返回 { shapes, assets }
 * assets: Map<zipPath, Uint8Array>
 */
export function extractUserAssetsFromShapes(shapes) {
  const assets = new Map();
  let assetIndex = 0;
  const nextAssetPath = (kind, ext) => {
    const path = `${HSL_ASSETS_DIR}${kind}-${assetIndex}.${ext}`;
    assetIndex += 1;
    return path;
  };

  const preparedShapes = (shapes || []).map((shapeRec) => {
    const rec = deepCloneJson(shapeRec);
    const spec = rec.shapeSpec;
    if (!spec) {
      return rec;
    }

    if (isDataUrl(spec.textureUrl) || (spec.textureId === CUSTOM_TEXTURE_ID && isDataUrl(spec.textureUrl))) {
      const { bytes, ext } = parseDataUrl(spec.textureUrl);
      const assetPath = nextAssetPath("texture", ext);
      assets.set(assetPath, bytes);
      spec.textureAsset = assetPath;
      spec.textureId = CUSTOM_TEXTURE_ID;
      delete spec.textureUrl;
    }

    if (isDataUrl(spec.imageUrl)) {
      const { bytes, ext } = parseDataUrl(spec.imageUrl);
      const assetPath = nextAssetPath("image", ext);
      assets.set(assetPath, bytes);
      spec.imageAsset = assetPath;
      delete spec.imageUrl;
    }

    return rec;
  });

  return { shapes: preparedShapes, assets };
}

/** 构建 .hsl 文档对象 */
export function buildHslDocument(state) {
  const { shapes, assets } = extractUserAssetsFromShapes(state.shapes);
  return {
    document: {
      format: HSL_FORMAT_ID,
      version: HSL_FORMAT_VERSION,
      savedAt: new Date().toISOString(),
      meshIndex: state.meshIndex ?? 0,
      selectedMeshNames: [...(state.selectedMeshNames || [])],
      lightDirection: state.lightDirection || { x: 0, y: 1, z: 0 },
      camera: state.camera || null,
      canvasSettings: state.canvasSettings || null,
      shapes,
      customDraw: state.customDraw ?? null,
      sceneHierarchy: state.sceneHierarchy ?? null
    },
    assets
  };
}

/** 校验 .hsl 文档结构 */
export function validateHslDocument(doc) {
  if (!doc || typeof doc !== "object") {
    return { ok: false, message: "文档内容无效" };
  }
  if (doc.format !== HSL_FORMAT_ID) {
    return { ok: false, message: "不支持的格式" };
  }
  if (!Number.isFinite(doc.version) || doc.version > HSL_FORMAT_VERSION) {
    return { ok: false, message: "不支持的格式版本" };
  }
  if (!Array.isArray(doc.shapes)) {
    return { ok: false, message: "形状数据缺失" };
  }
  return { ok: true };
}

/** 将 zip 内资源路径解析为 data URL */
function readAssetAsDataUrl(zip, assetPath) {
  const normalized = assetPath.replace(/\\/g, "/");
  const file = zip.file(normalized) || zip.file(normalized.replace(/^\.\//, ""));
  if (!file) {
    return "";
  }
  return file.async("base64").then((base64) => {
    const ext = normalized.split(".").pop()?.toLowerCase() || "png";
    const mime =
      ext === "jpg" || ext === "jpeg"
        ? "image/jpeg"
        : ext === "webp"
          ? "image/webp"
          : ext === "gif"
            ? "image/gif"
            : "image/png";
    return `data:${mime};base64,${base64}`;
  });
}

/** 将文档中的 asset 引用还原为 data URL，供场景重建使用 */
export async function resolveDocumentAssets(doc, zip) {
  const resolved = deepCloneJson(doc);
  const shapes = resolved.shapes || [];

  for (const rec of shapes) {
    const spec = rec.shapeSpec;
    if (!spec) {
      continue;
    }
    if (typeof spec.textureAsset === "string" && spec.textureAsset) {
      spec.textureUrl = await readAssetAsDataUrl(zip, spec.textureAsset);
      spec.textureId = CUSTOM_TEXTURE_ID;
      delete spec.textureAsset;
    }
    if (typeof spec.imageAsset === "string" && spec.imageAsset) {
      spec.imageUrl = await readAssetAsDataUrl(zip, spec.imageAsset);
      delete spec.imageAsset;
    }
  }

  return resolved;
}

/** 将项目打包为 zip Blob */
export async function createProjectZip(document, assets) {
  const zip = new JSZip();
  const hslText = JSON.stringify(document, null, 2);
  zip.file(HSL_MAIN_FILENAME, hslText);

  if (assets && assets.size > 0) {
    assets.forEach((bytes, path) => {
      zip.file(path, bytes);
    });
  }

  return zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } });
}

/** 解析 zip，返回 { document, hslFileName }；失败时抛出带 message 的错误 */
export async function parseProjectZip(arrayBuffer) {
  let zip;
  try {
    zip = await JSZip.loadAsync(arrayBuffer);
  } catch {
    throw new Error("不支持的格式");
  }

  const hslEntry = findHslEntry(zip);
  if (!hslEntry) {
    throw new Error("不支持的格式");
  }

  let doc;
  try {
    const text = await hslEntry.file.async("string");
    doc = JSON.parse(text);
  } catch {
    throw new Error("不支持的格式");
  }

  const validation = validateHslDocument(doc);
  if (!validation.ok) {
    throw new Error(validation.message || "不支持的格式");
  }

  const document = await resolveDocumentAssets(doc, zip);
  return { document, hslFileName: hslEntry.path, zip };
}

/** 触发浏览器下载 Blob */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/** 默认项目 zip 文件名 */
export function defaultProjectZipName(baseName = "未命名项目") {
  const safe = String(baseName).replace(/[\\/:*?"<>|]/g, "_").trim() || "未命名项目";
  return `${safe}.zip`;
}
