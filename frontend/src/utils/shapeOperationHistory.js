/**
 * 操作历史与全局撤销（Ctrl+Z/Y）共用的时间线
 * 路径: frontend/src/utils/shapeOperationHistory.js
 */

import { deepCloneJson, MAX_GLOBAL_UNDO } from "./playgroundGlobalHistory.js";

function createOpId() {
  return `op-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function trimOperationLog(log) {
  while (log.length > MAX_GLOBAL_UNDO) {
    log.shift();
  }
}

/** 创建一条可撤销操作元数据（写入 sceneOperationHistory） */
export function createOperationMeta(type, label, extra = {}) {
  return {
    id: createOpId(),
    at: new Date().toISOString(),
    type,
    label,
    ...extra
  };
}

/** 追加操作记录到场景时间线 */
export function appendOperationLogEntry(log, entry) {
  if (!Array.isArray(log)) {
    return null;
  }
  const record = {
    id: entry.id || createOpId(),
    at: entry.at || new Date().toISOString(),
    ...entry
  };
  log.push(record);
  trimOperationLog(log);
  return record;
}

/** 判断操作记录是否与某形状相关 */
export function operationEntryAffectsShape(entry, shapeName) {
  if (!shapeName || !entry) {
    return false;
  }
  if (entry.shapeName === shapeName) {
    return true;
  }
  if (Array.isArray(entry.shapeNames) && entry.shapeNames.includes(shapeName)) {
    return true;
  }
  return false;
}

/** 按单形状过滤操作时间线 */
export function filterOperationLogForShape(log, shapeName) {
  if (!shapeName || !Array.isArray(log)) {
    return [];
  }
  return log.filter((entry) => operationEntryAffectsShape(entry, shapeName));
}

/** 追加一条形状操作记录（保留 mesh 级快照，供项目序列化） */
export function appendShapeOperation(mesh, entry) {
  if (!mesh?.metadata) {
    return null;
  }
  const meta = mesh.metadata;
  if (!Array.isArray(meta.operationHistory)) {
    meta.operationHistory = [];
  }
  const opId = entry.id || createOpId();
  const at = entry.at || new Date().toISOString();
  const record = {
    id: opId,
    at,
    shapeSpecSnapshot: deepCloneJson(mesh.metadata.shapeSpec),
    transformSnapshot: {
      position: { x: mesh.position.x, y: mesh.position.y, z: mesh.position.z },
      scaling: { x: mesh.scaling.x, y: mesh.scaling.y, z: mesh.scaling.z },
      rotation: mesh.rotationQuaternion
        ? mesh.rotationQuaternion.asArray()
        : { x: mesh.rotation.x, y: mesh.rotation.y, z: mesh.rotation.z }
    },
    ...entry,
    id: opId,
    at
  };
  meta.operationHistory.push(record);
  while (meta.operationHistory.length > MAX_GLOBAL_UNDO) {
    meta.operationHistory.shift();
  }
  return meta.operationHistory.length - 1;
}

/** 获取形状操作历史 */
export function getShapeOperationHistory(mesh) {
  return Array.isArray(mesh?.metadata?.operationHistory) ? mesh.metadata.operationHistory : [];
}

/** 操作类型标签 */
export const OPERATION_TYPE_LABELS = {
  create: "创建",
  transform: "变换",
  move: "移动",
  rotate: "旋转",
  scale: "缩放",
  dye: "染色",
  boolean: "布尔运算",
  array: "阵列",
  align: "对齐",
  group: "编组",
  ungroup: "取消编组",
  component: "创建组件",
  rename: "重命名",
  adjust: "参数调整",
  delete: "删除",
  paste: "粘贴",
  cut: "剪切",
  visibility: "显隐",
  mirror: "镜像",
  clearScene: "清空场景",
  customDraw: "自定义绘制",
  light: "光照",
  vertex: "顶点调整",
  constraint: "约束"
};
