/**
 * Playground 场景大纲树：编组、层级、锁定、可见性
 * 路径: frontend/src/utils/playgroundSceneHierarchy.js
 */

import { deepCloneJson } from "./playgroundGlobalHistory.js";

/** 生成唯一节点 ID */
export function createHierarchyNodeId(prefix = "node") {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** 默认空大纲：根下直接挂形状 */
export function createDefaultSceneHierarchy() {
  return {
    rootId: "root",
    nodes: {
      root: {
        id: "root",
        type: "group",
        name: "场景",
        children: [],
        expanded: true
      }
    }
  };
}

/** 深拷贝大纲 */
export function cloneSceneHierarchy(hierarchy) {
  return deepCloneJson(hierarchy || createDefaultSceneHierarchy());
}

/** 在树中查找节点 */
export function findHierarchyNode(hierarchy, nodeId) {
  return hierarchy?.nodes?.[nodeId] || null;
}

/** 查找形状节点 ID */
export function findShapeNodeId(hierarchy, shapeName) {
  for (const node of Object.values(hierarchy?.nodes || {})) {
    if (node.type === "shape" && node.shapeName === shapeName) {
      return node.id;
    }
  }
  return null;
}

/** 形状所在编组/组件节点 ID，未编组则 null */
export function findGroupIdForShapeName(hierarchy, shapeName) {
  const shapeNodeId = findShapeNodeId(hierarchy, shapeName);
  if (!shapeNodeId) {
    return null;
  }
  const parentId = findParentNodeId(hierarchy, shapeNodeId);
  if (!parentId || parentId === (hierarchy?.rootId || "root")) {
    return null;
  }
  const parent = hierarchy?.nodes?.[parentId];
  if (parent?.type === "group" || parent?.type === "component") {
    return parentId;
  }
  return null;
}

/** 选中形状涉及的所有编组 ID（去重） */
export function collectGroupIdsForShapeNames(hierarchy, shapeNames) {
  const ids = new Set();
  for (const name of shapeNames || []) {
    const groupId = findGroupIdForShapeName(hierarchy, name);
    if (groupId) {
      ids.add(groupId);
    }
  }
  return [...ids];
}

/** 形状是否已在编组/组件内 */
export function isShapeInGroup(hierarchy, shapeName) {
  return !!findGroupIdForShapeName(hierarchy, shapeName);
}

/** 查找节点的父 ID */
export function findParentNodeId(hierarchy, nodeId) {
  if (!hierarchy || nodeId === "root") {
    return null;
  }
  for (const node of Object.values(hierarchy.nodes || {})) {
    if (Array.isArray(node.children) && node.children.includes(nodeId)) {
      return node.id;
    }
  }
  return null;
}

/** 从大纲移除节点（不递归删子节点定义，由调用方处理） */
export function removeNodeFromParent(hierarchy, nodeId) {
  const parentId = findParentNodeId(hierarchy, nodeId);
  if (!parentId) {
    return;
  }
  const parent = hierarchy.nodes[parentId];
  parent.children = (parent.children || []).filter((id) => id !== nodeId);
}

/** 确保所有形状在大纲中有对应节点 */
export function syncHierarchyWithShapes(hierarchy, shapeNames) {
  const h = hierarchy?.nodes ? hierarchy : createDefaultSceneHierarchy();
  const root = h.nodes[h.rootId || "root"];
  if (!root) {
    return createDefaultSceneHierarchy();
  }
  const names = new Set(shapeNames || []);
  const existingShapeNames = new Set();

  for (const node of Object.values(h.nodes)) {
    if (node.type === "shape" && node.shapeName) {
      existingShapeNames.add(node.shapeName);
      if (!names.has(node.shapeName)) {
        removeNodeFromParent(h, node.id);
        delete h.nodes[node.id];
      }
    }
  }

  for (const name of names) {
    if (!existingShapeNames.has(name)) {
      const id = createHierarchyNodeId("shape");
      h.nodes[id] = {
        id,
        type: "shape",
        name,
        shapeName: name,
        children: []
      };
      root.children.push(id);
    }
  }

  return h;
}

/** 将选中形状编组 */
export function groupShapesInHierarchy(hierarchy, shapeNames, groupName = "编组") {
  const h = cloneSceneHierarchy(hierarchy);
  const root = h.nodes[h.rootId || "root"];
  const names = new Set(shapeNames || []);
  if (!names.size) {
    return h;
  }

  const groupId = createHierarchyNodeId("group");
  h.nodes[groupId] = {
    id: groupId,
    type: "group",
    name: groupName,
    children: [],
    expanded: true
  };

  const collectFromParent = (parentId) => {
    const parent = h.nodes[parentId];
    if (!parent?.children) {
      return;
    }
    const next = [];
    for (const childId of parent.children) {
      const child = h.nodes[childId];
      if (child?.type === "shape" && names.has(child.shapeName)) {
        h.nodes[groupId].children.push(childId);
      } else {
        next.push(childId);
        if (child?.type === "group" || child?.type === "component") {
          collectFromParent(childId);
        }
      }
    }
    parent.children = next;
  };

  collectFromParent(root.id);
  if (!h.nodes[groupId].children.length) {
    delete h.nodes[groupId];
    return h;
  }
  root.children.push(groupId);
  return h;
}

/** 解组：将子节点提升到父级 */
export function ungroupNodeInHierarchy(hierarchy, groupId) {
  const h = cloneSceneHierarchy(hierarchy);
  const group = h.nodes[groupId];
  if (!group || (group.type !== "group" && group.type !== "component")) {
    return h;
  }
  const parentId = findParentNodeId(h, groupId);
  if (!parentId) {
    return h;
  }
  const parent = h.nodes[parentId];
  const idx = parent.children.indexOf(groupId);
  const lifted = [...(group.children || [])];
  parent.children.splice(idx, 1, ...lifted);
  delete h.nodes[groupId];
  return h;
}

/** 创建组件原型并实例化 */
export function createComponentFromShapes(hierarchy, shapeNames, componentName = "组件") {
  const h = groupShapesInHierarchy(hierarchy, shapeNames, componentName);
  const groupId = Object.values(h.nodes).find(
    (n) => n.type === "group" && n.name === componentName && n.children?.length
  )?.id;
  if (groupId) {
    h.nodes[groupId].type = "component";
    h.nodes[groupId].isComponent = true;
  }
  return { hierarchy: h, componentId: groupId };
}

/** 扁平化大纲为渲染列表（带缩进层级） */
export function flattenHierarchyForDisplay(hierarchy, filter = "") {
  const h = hierarchy?.nodes ? hierarchy : createDefaultSceneHierarchy();
  const rootId = h.rootId || "root";
  const result = [];
  const q = (filter || "").trim().toLowerCase();

  const walk = (nodeId, depth) => {
    const node = h.nodes[nodeId];
    if (!node) {
      return;
    }
    if (nodeId === rootId && node.type === "group") {
      (node.children || []).forEach((cid) => walk(cid, 0));
      return;
    }
    const label = node.name || node.shapeName || node.id;
    const match = !q || label.toLowerCase().includes(q) || (node.shapeName || "").toLowerCase().includes(q);
    if (match) {
      result.push({ ...node, depth, label });
    }
    if (node.type === "group" || node.type === "component") {
      if (node.expanded !== false) {
        (node.children || []).forEach((cid) => walk(cid, depth + 1));
      }
    }
  };

  walk(rootId, 0);
  return result;
}

/** 获取编组/组件下所有形状名 */
export function collectShapeNamesInNode(hierarchy, nodeId) {
  const h = hierarchy?.nodes ? hierarchy : createDefaultSceneHierarchy();
  const names = [];
  const walk = (id) => {
    const node = h.nodes[id];
    if (!node) {
      return;
    }
    if (node.type === "shape" && node.shapeName) {
      names.push(node.shapeName);
    }
    (node.children || []).forEach(walk);
  };
  walk(nodeId);
  return names;
}

/** 分配下一个未占用的编组显示名：编组1、编组2… */
export function allocateNextGroupDisplayName(hierarchy, prefix = "编组") {
  const used = new Set();
  for (const node of Object.values(hierarchy?.nodes || {})) {
    if (node?.type === "group" || node?.type === "component") {
      if (node.name) {
        used.add(node.name);
      }
    }
  }
  let index = 1;
  while (used.has(`${prefix}${index}`)) {
    index += 1;
  }
  return `${prefix}${index}`;
}

/** 重命名形状大纲节点（同步 shapeName） */
export function renameShapeNodeInHierarchy(hierarchy, nodeId, newShapeName) {
  const h = cloneSceneHierarchy(hierarchy);
  const node = h.nodes[nodeId];
  if (node?.type === "shape" && newShapeName) {
    node.name = newShapeName;
    node.shapeName = newShapeName;
  }
  return h;
}

/** 重命名大纲节点 */
export function renameHierarchyNode(hierarchy, nodeId, newName) {
  const h = cloneSceneHierarchy(hierarchy);
  const node = h.nodes[nodeId];
  if (node && newName) {
    node.name = newName;
  }
  return h;
}

/** 切换节点展开 */
export function toggleHierarchyNodeExpanded(hierarchy, nodeId) {
  const h = cloneSceneHierarchy(hierarchy);
  const node = h.nodes[nodeId];
  if (node && (node.type === "group" || node.type === "component")) {
    node.expanded = node.expanded === false;
  }
  return h;
}
