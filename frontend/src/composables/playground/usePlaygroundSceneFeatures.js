/**
 * Playground 场景增强：布尔、排列、编组、约束、历史
 * 路径: frontend/src/composables/playground/usePlaygroundSceneFeatures.js
 */

import { Vector3 } from "@babylonjs/core";
import {
  createDefaultSceneHierarchy,
  syncHierarchyWithShapes,
  groupShapesInHierarchy,
  ungroupNodeInHierarchy,
  renameHierarchyNode,
  renameShapeNodeInHierarchy,
  findShapeNodeId,
  toggleHierarchyNodeExpanded,
  collectShapeNamesInNode,
  flattenHierarchyForDisplay,
  collectGroupIdsForShapeNames,
  isShapeInGroup,
  allocateNextGroupDisplayName
} from "../../utils/playgroundSceneHierarchy.js";
import {
  booleanMeshes,
  createBooleanResultMesh,
  BOOLEAN_OP_LABELS
} from "../../utils/shapeBooleanOps.js";
import {
  computeLinearArrayOffsets,
  computeRadialArrayTransforms,
  computeAlignDeltas,
  computeDistributeDeltas,
  getWorldAxisUnitVector,
  getAxisLinePivot,
  getCustomAxisLinePivot,
  rotateMeshAroundWorldAxis,
  ALIGN_MODES
} from "../../utils/shapeArrayAlign.js";
import {
  playgroundRadialAxisPickData,
  playgroundRadialAxisPickMethods
} from "./useRadialAxisPick.js";
import {
  createOperationMeta,
  operationEntryAffectsShape,
  OPERATION_TYPE_LABELS
} from "../../utils/shapeOperationHistory.js";
import {
  applyConstraint,
  addConstraintToMeshes,
  applyPositionDelta,
  applyScaleOnAxis,
  CONSTRAINT_TYPES
} from "../../utils/shapeConstraints.js";
import { deepCloneJson } from "../../utils/playgroundGlobalHistory.js";

export function playgroundSceneFeaturesData() {
  return {
    ...playgroundRadialAxisPickData(),
    sceneHierarchy: createDefaultSceneHierarchy(),
    booleanOpMode: "union",
    booleanDestructive: true,
    arrayLinearCount: 3,
    arrayLinearSpacing: 2,
    arrayLinearAxis: "x",
    arrayRadialCount: 6,
    arrayRadialAngle: 360,
    arrayRadialAxis: "y",
    alignMode: "center-x",
    distributeAxis: "x",
    sideDockWidth: 280,
    sideDockCollapsed: false,
    outlinerFilter: "",
    propertiesPanelTab: "transform",
    /** 编组右键菜单：屏幕坐标 + 菜单项 + 触发上下文 */
    groupContextMenu: {
      visible: false,
      x: 0,
      y: 0,
      items: [],
      context: null
    },
    /** 大纲内联重命名状态 */
    outlinerInlineRename: {
      nodeId: null,
      draft: ""
    },
    sceneOperationHistory: [],
    /** 操作历史游标：指向当前生效的最后一条记录索引，-1 表示尚无记录 */
    operationHistoryCursor: -1,
    lastExportQuality: null,
    lastExportFormat: null
  };
}

export const playgroundSceneFeaturesMethods = {
  syncSceneHierarchyFromMeshes() {
    const names = this.getShapeMeshes().map((m) => m.name);
    this.sceneHierarchy = syncHierarchyWithShapes(this.sceneHierarchy, names);
  },

  getOutlinerFlatList() {
    return flattenHierarchyForDisplay(this.sceneHierarchy, this.outlinerFilter);
  },

  /** 为大纲节点附加显隐/锁定状态（形状读 mesh，编组读子项聚合） */
  enrichOutlinerDisplayNode(node) {
    if (node.type === "shape" && node.shapeName) {
      const mesh = this.getMeshByName(node.shapeName);
      return {
        ...node,
        hidden: this.isMeshLogicallyHidden(mesh),
        locked: this.isShapeLocked(mesh)
      };
    }
    if (node.type === "group" || node.type === "component") {
      const names = collectShapeNamesInNode(this.sceneHierarchy, node.id);
      const meshes = names.map((name) => this.getMeshByName(name)).filter(Boolean);
      if (!meshes.length) {
        return { ...node, hidden: false, locked: false };
      }
      return {
        ...node,
        hidden: meshes.every((mesh) => this.isMeshLogicallyHidden(mesh)),
        locked: meshes.every((mesh) => this.isShapeLocked(mesh))
      };
    }
    return node;
  },

  getMeshesInOutlinerGroup(nodeId) {
    const names = collectShapeNamesInNode(this.sceneHierarchy, nodeId);
    return names.map((name) => this.getMeshByName(name)).filter(Boolean);
  },

  /**
   * 场景大纲选择（独立于画布框选/点选工具）：
   * - 普通点击未选中项：仅选中该项（替换当前选择）
   * - 普通点击已选中项：取消该项选择，保留其余选中
   * - Ctrl/Cmd+点击：切换该项（加入或移出多选，不取消其他已选项）
   */
  previewOutlinerShapeSelection(shapeName, multiPick, previousNames) {
    const isSelected = previousNames.includes(shapeName);
    if (multiPick) {
      if (isSelected) {
        return previousNames.filter((n) => n !== shapeName);
      }
      return [...new Set([...previousNames, shapeName])];
    }
    if (isSelected) {
      return previousNames.filter((n) => n !== shapeName);
    }
    return [shapeName];
  },

  previewOutlinerGroupSelection(names, multiPick, previousNames) {
    const allSelected = names.every((n) => previousNames.includes(n));
    if (multiPick) {
      if (allSelected) {
        return previousNames.filter((n) => !names.includes(n));
      }
      return [...new Set([...previousNames, ...names])];
    }
    if (allSelected) {
      return previousNames.filter((n) => !names.includes(n));
    }
    return [...names];
  },

  applySelectionNames(nextNames) {
    const names = [...new Set(nextNames)];
    const nextSingle = names.length === 1 ? names[0] : null;
    const keepVertexTarget = nextSingle && this.translateVertexTarget?.meshName === nextSingle;
    if (!keepVertexTarget) {
      this.translateVertexTarget = null;
      this.hoveredTranslateVertexKey = null;
    }
    this.selectedMeshNames = names;
    this.refreshMeshHighlights();
    this.updateTranslateGizmo();
    this.updateRotateGizmo();
    this.updateScaleGizmo();
    this.updateMirrorGizmo();
    this.bumpAdjustPanelRevision();
  },

  onOutlinerSelectNode(node, nativeEvent) {
    if (!node) {
      return;
    }
    const previousNames = [...this.selectedMeshNames];
    const multiPick = !!(nativeEvent?.ctrlKey || nativeEvent?.metaKey);
    let nextNames = previousNames;

    if (node.type === "shape" && node.shapeName) {
      if (!this.getMeshByName(node.shapeName)) {
        return;
      }
      nextNames = this.previewOutlinerShapeSelection(node.shapeName, multiPick, previousNames);
    } else if (node.type === "group" || node.type === "component") {
      const names = collectShapeNamesInNode(this.sceneHierarchy, node.id);
      if (!names.length) {
        return;
      }
      const meshes = names.map((n) => this.getMeshByName(n)).filter(Boolean);
      if (!meshes.length) {
        return;
      }
      nextNames = this.previewOutlinerGroupSelection(
        meshes.map((m) => m.name),
        multiPick,
        previousNames
      );
    } else {
      return;
    }

    this.applySelectionNames(nextNames);
  },

  applyOutlinerShapeSelection(shapeName, multiPick) {
    const mesh = this.getMeshByName(shapeName);
    if (!mesh) {
      return;
    }
    const previousNames = [...this.selectedMeshNames];
    const nextNames = this.previewOutlinerShapeSelection(shapeName, multiPick, previousNames);
    this.applySelectionNames(nextNames);
  },

  onOutlinerToggleExpand(nodeId) {
    this.sceneHierarchy = toggleHierarchyNodeExpanded(this.sceneHierarchy, nodeId);
  },

  onOutlinerRenameNode(nodeId, newName) {
    this.renameOutlinerNode(nodeId, newName);
  },

  /** 解析唯一形状网格名（冲突时追加 -1、-2…） */
  resolveUniqueShapeMeshName(desiredBase, excludeName = "") {
    const base = (desiredBase || "").trim() || excludeName;
    if (!base) {
      return excludeName;
    }
    if (base === excludeName || !this.getMeshByName(base)) {
      return base;
    }
    let index = 1;
    let candidate = `${base}-${index}`;
    while (this.getMeshByName(candidate)) {
      index += 1;
      candidate = `${base}-${index}`;
    }
    return candidate;
  },

  /** 重命名大纲中的形状或编组 */
  renameOutlinerNode(nodeId, rawName) {
    const trimmed = (rawName || "").trim();
    if (!trimmed || !nodeId) {
      return;
    }
    const node = this.sceneHierarchy?.nodes?.[nodeId];
    if (!node) {
      return;
    }

    if (node.type === "group" || node.type === "component") {
      if ((node.name || "") === trimmed) {
        return;
      }
      this.pushGlobalUndoBeforeMutation(
        createOperationMeta("rename", OPERATION_TYPE_LABELS.rename, { scope: "scene" })
      );
      this.sceneHierarchy = renameHierarchyNode(this.sceneHierarchy, nodeId, trimmed);
      return;
    }

    if (node.type === "shape" && node.shapeName) {
      this.renameShapeMeshByName(node.shapeName, trimmed);
    }
  },

  /** 重命名场景中的形状网格及大纲节点 */
  renameShapeMeshByName(oldName, desiredBase) {
    const mesh = this.getMeshByName(oldName);
    if (!mesh) {
      return;
    }
    const shapeNodeId = findShapeNodeId(this.sceneHierarchy, oldName);
    const nextName = this.resolveUniqueShapeMeshName(desiredBase, oldName);
    const hierarchyNode = shapeNodeId ? this.sceneHierarchy?.nodes?.[shapeNodeId] : null;
    const currentDisplayName = hierarchyNode?.name || oldName;
    if (nextName === oldName && currentDisplayName === (desiredBase || "").trim()) {
      return;
    }

    this.pushGlobalUndoBeforeMutation(
      createOperationMeta("rename", OPERATION_TYPE_LABELS.rename, {
        shapeName: oldName,
        scope: "shape"
      })
    );

    if (nextName !== oldName) {
      mesh.name = nextName;
      this.selectedMeshNames = this.selectedMeshNames.map((name) =>
        name === oldName ? nextName : name
      );
      if (this.hoveredMeshName === oldName) {
        this.hoveredMeshName = nextName;
      }
      if (this.deletePressCandidateName === oldName) {
        this.deletePressCandidateName = nextName;
      }
      if (this.translateVertexTarget?.meshName === oldName) {
        this.translateVertexTarget = { ...this.translateVertexTarget, meshName: nextName };
      }
      if (this.selectedMeshNames.length === 1 && this.selectedMeshNames[0] === nextName) {
        this.adjustForm.meshName = nextName;
      }
    }

    if (shapeNodeId) {
      this.sceneHierarchy = renameShapeNodeInHierarchy(this.sceneHierarchy, shapeNodeId, nextName);
    } else {
      this.syncSceneHierarchyFromMeshes();
    }

    this.refreshMeshHighlights();
    this.updateTranslateGizmo();
    this.updateRotateGizmo();
    this.updateScaleGizmo();
    this.updateMirrorGizmo();
    this.bumpAdjustPanelRevision?.();
  },

  beginOutlinerInlineRename(node) {
    if (!node?.id) {
      return;
    }
    const hierarchyNode = this.sceneHierarchy?.nodes?.[node.id];
    const label = hierarchyNode?.name || node.label || node.shapeName || "";
    this.outlinerInlineRename = {
      nodeId: node.id,
      draft: label
    };
  },

  commitOutlinerInlineRename() {
    const { nodeId, draft } = this.outlinerInlineRename || {};
    this.outlinerInlineRename = { nodeId: null, draft: "" };
    if (!nodeId) {
      return;
    }
    this.renameOutlinerNode(nodeId, draft);
  },

  cancelOutlinerInlineRename() {
    this.outlinerInlineRename = { nodeId: null, draft: "" };
  },

  onOutlinerInlineRenameDraftUpdate(value) {
    this.outlinerInlineRename = {
      ...this.outlinerInlineRename,
      draft: value
    };
  },

  onOutlinerToggleVisibility(shapeName) {
    const mesh = this.getMeshByName(shapeName);
    if (!mesh) {
      return;
    }
    const meta = mesh.metadata || (mesh.metadata = {});
    const hidden = meta.userHidden === true;
    this.pushGlobalUndoBeforeMutation(
      createOperationMeta("visibility", hidden ? "显示形状" : "隐藏形状", {
        shapeName,
        scope: "shape"
      })
    );
    meta.userHidden = !hidden;
    mesh.isVisible = hidden;
    this.refreshMeshHighlights();
    if (this.shouldShowHiddenAsGhost()) {
      this.applyVisibilityToolGhostPreview();
    }
  },

  onOutlinerToggleLock(shapeName) {
    const mesh = this.getMeshByName(shapeName);
    if (!mesh) {
      return;
    }
    const meta = mesh.metadata || (mesh.metadata = {});
    meta.userLocked = !meta.userLocked;
  },

  /** 切换编组内全部形状的可见性 */
  onOutlinerToggleGroupVisibility(nodeId) {
    const meshes = this.getMeshesInOutlinerGroup(nodeId);
    if (!meshes.length) {
      return;
    }
    const allHidden = meshes.every((mesh) => this.isMeshLogicallyHidden(mesh));
    const nextHidden = !allHidden;
    this.pushGlobalUndoBeforeMutation(
      createOperationMeta("visibility", nextHidden ? "隐藏编组" : "显示编组", {
        shapeNames: meshes.map((mesh) => mesh.name),
        scope: "scene"
      })
    );
    meshes.forEach((mesh) => {
      const meta = mesh.metadata || (mesh.metadata = {});
      meta.userHidden = nextHidden;
      mesh.isVisible = !nextHidden;
    });
    this.refreshMeshHighlights();
    if (this.shouldShowHiddenAsGhost()) {
      this.applyVisibilityToolGhostPreview();
    }
  },

  /** 切换编组内全部形状的锁定状态 */
  onOutlinerToggleGroupLock(nodeId) {
    const meshes = this.getMeshesInOutlinerGroup(nodeId);
    if (!meshes.length) {
      return;
    }
    const allLocked = meshes.every((mesh) => this.isShapeLocked(mesh));
    const nextLocked = !allLocked;
    meshes.forEach((mesh) => {
      const meta = mesh.metadata || (mesh.metadata = {});
      meta.userLocked = nextLocked;
    });
  },

  isShapeLocked(meshOrName) {
    const mesh = typeof meshOrName === "string" ? this.getMeshByName(meshOrName) : meshOrName;
    return mesh?.metadata?.userLocked === true;
  },

  groupSelectedShapes() {
    if (this.selectedMeshNames.length < 2) {
      return;
    }
    this.pushGlobalUndoBeforeMutation(
      createOperationMeta("group", OPERATION_TYPE_LABELS.group, {
        shapeNames: [...this.selectedMeshNames],
        scope: "scene"
      })
    );
    this.sceneHierarchy = groupShapesInHierarchy(
      this.sceneHierarchy,
      this.selectedMeshNames,
      allocateNextGroupDisplayName(this.sceneHierarchy)
    );
  },

  ungroupSelectedNode(nodeId) {
    this.pushGlobalUndoBeforeMutation(
      createOperationMeta("ungroup", OPERATION_TYPE_LABELS.ungroup, { scope: "scene" })
    );
    this.sceneHierarchy = ungroupNodeInHierarchy(this.sceneHierarchy, nodeId);
  },

  /** 取消选中形状涉及的所有编组 */
  ungroupGroupsForSelectedShapes(groupIds = null) {
    const ids =
      groupIds ||
      collectGroupIdsForShapeNames(this.sceneHierarchy, this.selectedMeshNames);
    if (!ids.length) {
      return;
    }
    this.pushGlobalUndoBeforeMutation(
      createOperationMeta("ungroup", OPERATION_TYPE_LABELS.ungroup, { scope: "scene" })
    );
    let h = this.sceneHierarchy;
    for (const id of ids) {
      h = ungroupNodeInHierarchy(h, id);
    }
    this.sceneHierarchy = h;
  },

  /** 取消已有编组后，将当前选中形状合并为新编组 */
  regroupSelectedShapes() {
    const names = [...this.selectedMeshNames];
    if (names.length < 2) {
      return;
    }
    this.pushGlobalUndoBeforeMutation(
      createOperationMeta("group", OPERATION_TYPE_LABELS.group, {
        shapeNames: names,
        scope: "scene"
      })
    );
    let h = this.sceneHierarchy;
    for (const id of collectGroupIdsForShapeNames(h, names)) {
      h = ungroupNodeInHierarchy(h, id);
    }
    this.sceneHierarchy = groupShapesInHierarchy(
      h,
      names,
      allocateNextGroupDisplayName(h)
    );
  },

  closeGroupContextMenu() {
    this.groupContextMenu = {
      visible: false,
      x: 0,
      y: 0,
      items: [],
      context: null
    };
  },

  /** 编组相关菜单项（不含重命名） */
  buildGroupOperationMenuItems() {
    const selected = [...this.selectedMeshNames];
    const groupIds = collectGroupIdsForShapeNames(this.sceneHierarchy, selected);
    const hasGrouped = groupIds.length > 0;
    const hasUngrouped = selected.some((name) => !isShapeInGroup(this.sceneHierarchy, name));

    if (hasGrouped && hasUngrouped) {
      return [
        { id: "ungroup", label: "取消编组", disabled: false },
        { id: "regroup", label: "重新组合", disabled: false }
      ];
    }

    if (hasGrouped) {
      return [{ id: "ungroup", label: "取消编组", disabled: false }];
    }

    return [{ id: "group", label: "编组", disabled: selected.length < 2 }];
  },

  /** 根据当前选中与右键目标，生成右键菜单项 */
  buildGroupContextMenuItems(context) {
    const targetNode = context?.targetNode;
    const isOutliner = context?.source === "outliner";
    const items = [];

    if (targetNode?.type === "group" || targetNode?.type === "component") {
      items.push({ id: "ungroup", label: "取消编组", disabled: false });
    } else if (context?.source === "canvas") {
      items.push(...this.buildGroupOperationMenuItems());
    } else if (
      isOutliner &&
      targetNode?.type === "shape" &&
      targetNode.shapeName &&
      this.selectedMeshNames.includes(targetNode.shapeName)
    ) {
      items.push(...this.buildGroupOperationMenuItems());
    }

    if (
      isOutliner &&
      targetNode &&
      (targetNode.type === "shape" ||
        targetNode.type === "group" ||
        targetNode.type === "component")
    ) {
      items.push({ id: "rename", label: "重命名", disabled: false });
    }

    return items;
  },

  /** 打开编组右键菜单（画布或大纲） */
  openGroupContextMenu(nativeEvent, context) {
    if (!nativeEvent) {
      return;
    }
    const items = this.buildGroupContextMenuItems(context);
    if (!items.length) {
      return;
    }
    const menuWidth = 168;
    const menuHeight = items.length * 32 + 8;
    let x = nativeEvent.clientX;
    let y = nativeEvent.clientY;
    if (typeof window !== "undefined") {
      x = Math.min(x, window.innerWidth - menuWidth - 8);
      y = Math.min(y, window.innerHeight - menuHeight - 8);
    }
    this.groupContextMenu = {
      visible: true,
      x,
      y,
      items,
      context: context || null
    };
  },

  /** 大纲树右键：任意形状或编组节点均可弹出菜单 */
  onOutlinerGroupContextMenu(payload) {
    const { node, event: nativeEvent } = payload || {};
    if (!node || !nativeEvent) {
      return;
    }
    if (node.type !== "shape" && node.type !== "group" && node.type !== "component") {
      return;
    }
    this.openGroupContextMenu(nativeEvent, {
      source: "outliner",
      targetNode: node,
      targetMeshName: node.shapeName || null
    });
  },

  /** 画布右键：仅当点击处为已选中形状时弹出菜单 */
  handleCanvasContextMenu(nativeEvent) {
    this.closeGroupContextMenu();
    if (!this.scene || !this.camera || !nativeEvent) {
      return;
    }
    const canvas = this.$refs?.renderCanvas;
    if (!canvas) {
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const pickX = nativeEvent.clientX - rect.left;
    const pickY = nativeEvent.clientY - rect.top;
    const pickInfo = this.scene.pick(
      pickX,
      pickY,
      (mesh) => this.isShapeMesh(mesh),
      this.camera
    );
    const mesh = this.pickTopShapeMesh(pickInfo);
    if (!mesh || !this.selectedMeshNames.includes(mesh.name)) {
      return;
    }
    this.openGroupContextMenu(nativeEvent, {
      source: "canvas",
      targetMeshName: mesh.name
    });
  },

  onGroupContextMenuSelect(actionId) {
    const ctx = this.groupContextMenu.context;
    this.closeGroupContextMenu();
    if (actionId === "group") {
      this.groupSelectedShapes();
      return;
    }
    if (actionId === "ungroup") {
      if (ctx?.targetNode?.type === "group" || ctx?.targetNode?.type === "component") {
        this.ungroupSelectedNode(ctx.targetNode.id);
      } else {
        this.ungroupGroupsForSelectedShapes();
      }
      return;
    }
    if (actionId === "regroup") {
      this.regroupSelectedShapes();
      return;
    }
    if (actionId === "rename") {
      const node = ctx?.targetNode;
      if (node) {
        this.beginOutlinerInlineRename(node);
      }
    }
  },

  onGroupContextMenuDismiss() {
    this.closeGroupContextMenu();
  },

  /** 布尔运算：取选中前两个形状 */
  applyBooleanOperation() {
    try {
      const meshes = this.getSelectedMeshes();
      if (meshes.length < 2) {
        this.showPlaygroundToast(
          "请至少选中两个实体形状（先选主体，再选工具形状）。",
          "error"
        );
        return;
      }
      const [meshA, meshB] = meshes;
      const result = booleanMeshes(meshA, meshB, this.booleanOpMode);
      if (!result.ok) {
        this.showPlaygroundToast(result.message || "布尔运算失败。", "error");
        return;
      }
      this.pushGlobalUndoBeforeMutation(
        createOperationMeta("boolean", `${OPERATION_TYPE_LABELS.boolean}（${BOOLEAN_OP_LABELS[this.booleanOpMode] || this.booleanOpMode}）`, {
          shapeNames: [meshA.name, meshB.name],
          scope: "shape"
        })
      );
      const sourceSpec = deepCloneJson(meshA.metadata?.shapeSpec || {});
      const newName = this.allocatePastedShapeName({ kind: "customMultiFaceSolid" });
      const newMesh = createBooleanResultMesh(this.scene, newName, result.meshData, sourceSpec);
      if (!newMesh) {
        this.showPlaygroundToast("无法生成布尔结果网格。", "error");
        return;
      }
      this.applyShapeFillFromSpec(newMesh, newMesh.metadata.shapeSpec, { doubleSided: true });
      if (this.booleanDestructive) {
        meshA.dispose();
        meshB.dispose();
        this.selectedMeshNames = [newName];
      } else {
        this.selectedMeshNames = [...this.selectedMeshNames, newName];
      }
      this.syncSceneHierarchyFromMeshes();
      this.refreshMeshHighlights();
      this.updateTranslateGizmo();
      this.updateRotateGizmo();
      this.updateScaleGizmo();
      this.updateMirrorGizmo();
      this.showPlaygroundToast("布尔运算完成。", "success");
      this.hydrateAdjustFormFromSelection();
      this.bumpAdjustPanelRevision();
    } catch (err) {
      console.error(err);
      this.showPlaygroundToast(err?.message || "布尔运算发生未知错误。", "error");
    }
  },

  /** 线性阵列 */
  applyLinearArray() {
    const meshes = this.getSelectedMeshes();
    if (!meshes.length) {
      return;
    }
    this.pushGlobalUndoBeforeMutation(
      createOperationMeta("array", "线性阵列", {
        shapeName: meshes[0]?.name,
        scope: "shape"
      })
    );
    const base = meshes[0];
    const offsets = computeLinearArrayOffsets(this.arrayLinearCount, this.arrayLinearSpacing, this.arrayLinearAxis);
    const created = [];
    for (let i = 1; i < offsets.length; i += 1) {
      const off = offsets[i];
      const rec = deepCloneJson(this.serializeShapeMesh(base));
      const name = this.allocatePastedShapeName(rec.shapeSpec);
      rec.name = name;
      rec.position = {
        x: base.position.x + off.x,
        y: base.position.y + off.y,
        z: base.position.z + off.z
      };
      const mesh = this.rebuildShapeFromRecord(rec);
      if (mesh) {
        created.push(name);
      }
    }
    if (created.length) {
      this.selectedMeshNames = created;
    }
    this.syncSceneHierarchyFromMeshes();
    this.refreshMeshHighlights();
  },

  /** 环形阵列：份数为最终形状总数，均匀分角后全部重新生成并移除原形状 */
  applyRadialArray() {
    const meshes = this.getSelectedMeshes();
    if (!meshes.length) {
      return;
    }
    if (this.arrayRadialAxis === "custom") {
      if (this.radialAxisPickActive) {
        this.showPlaygroundToast?.("正在拾取旋转轴，请完成两个端点的确认。", "info");
        return;
      }
      this.startRadialAxisPick();
      return;
    }
    this.executeRadialArray();
  },

  /** 使用已拾取的自定义轴执行环形阵列 */
  executeRadialArrayWithCustomAxis(axisDef) {
    if (!axisDef?.origin || !axisDef?.unit) {
      this.showPlaygroundToast?.("自定义旋转轴无效。", "error");
      return;
    }
    this.executeRadialArray({
      axisVector: axisDef.unit.clone(),
      pivotForMesh: (worldPos) => getCustomAxisLinePivot(worldPos, axisDef.origin, axisDef.unit)
    });
  },

  executeRadialArray(axisOverride = null) {
    const meshes = this.getSelectedMeshes();
    if (!meshes.length) {
      return;
    }
    this.pushGlobalUndoBeforeMutation(
      createOperationMeta("array", "环形阵列", {
        shapeName: meshes[0]?.name,
        scope: "shape"
      })
    );
    const base = meshes[0];
    const baseName = base.name;
    base.computeWorldMatrix(true);
    const baseWorldPos = base.getAbsolutePosition().clone();
    const axis = this.arrayRadialAxis;
    let axisVector;
    let pivot;
    if (axisOverride) {
      axisVector = axisOverride.axisVector;
      pivot = axisOverride.pivotForMesh(baseWorldPos);
    } else {
      axisVector = getWorldAxisUnitVector(axis);
      pivot = getAxisLinePivot(baseWorldPos, axis);
    }
    const transforms = computeRadialArrayTransforms(this.arrayRadialCount, this.arrayRadialAngle);
    const created = [];
    for (const t of transforms) {
      const rec = deepCloneJson(this.serializeShapeMesh(base));
      const name = this.allocatePastedShapeName(rec.shapeSpec);
      rec.name = name;
      const mesh = this.rebuildShapeFromRecord(rec);
      if (!mesh) {
        continue;
      }
      rotateMeshAroundWorldAxis(mesh, pivot, axisVector, t.angleRad);
      created.push(name);
    }
    if (base && !base.isDisposed()) {
      base.dispose();
    }
    this.selectedMeshNames = created.length
      ? created
      : this.selectedMeshNames.filter((n) => n !== baseName);
    this.syncSceneHierarchyFromMeshes();
    this.refreshMeshHighlights();
    this.updateTranslateGizmo?.();
    this.updateRotateGizmo?.();
    this.updateScaleGizmo?.();
    this.hydrateAdjustFormFromSelection?.();
    if (created.length) {
      this.showPlaygroundToast?.("环形阵列完成。", "success");
    }
    this.restoreRadialAxisPickToolDetails?.();
  },

  applyAlignSelected() {
    const meshes = this.getSelectedMeshes();
    if (meshes.length < 2) {
      return;
    }
    this.pushGlobalUndoBeforeMutation(
      createOperationMeta("align", OPERATION_TYPE_LABELS.align, {
        shapeNames: meshes.map((m) => m.name),
        scope: "shape"
      })
    );
    const deltas = computeAlignDeltas(meshes, this.alignMode);
    deltas.forEach((delta, name) => {
      const mesh = this.getMeshByName(name);
      if (mesh) {
        applyPositionDelta(mesh, delta);
      }
    });
    this.refreshMeshHighlights();
    this.updateTranslateGizmo();
    this.hydrateAdjustFormFromSelection();
  },

  applyDistributeSelected() {
    const meshes = this.getSelectedMeshes();
    if (meshes.length < 3) {
      return;
    }
    this.pushGlobalUndoBeforeMutation(
      createOperationMeta("align", "等距分布", {
        shapeNames: meshes.map((m) => m.name),
        scope: "shape"
      })
    );
    const deltas = computeDistributeDeltas(meshes, this.distributeAxis);
    deltas.forEach((delta, name) => {
      const mesh = this.getMeshByName(name);
      if (mesh) {
        applyPositionDelta(mesh, delta);
      }
    });
    this.refreshMeshHighlights();
    this.updateTranslateGizmo();
  },

  applyConstraintToSelection(constraintType) {
    const meshes = this.getSelectedMeshes();
    if (meshes.length < 2) {
      return;
    }
    this.pushGlobalUndoBeforeMutation(
      createOperationMeta("constraint", OPERATION_TYPE_LABELS.constraint, {
        shapeNames: meshes.map((m) => m.name),
        scope: "shape"
      })
    );
    const result = applyConstraint(meshes, constraintType);
    if (result.positions) {
      result.positions.forEach((delta, name) => {
        const mesh = this.getMeshByName(name);
        if (mesh) {
          applyPositionDelta(mesh, delta);
        }
      });
    }
    if (result.scales) {
      result.scales.forEach((payload, name) => {
        const mesh = this.getMeshByName(name);
        if (mesh) {
          applyScaleOnAxis(mesh, payload.scaleAxis, payload.newScale);
        }
      });
    }
    addConstraintToMeshes(meshes, constraintType);
    this.refreshMeshHighlights();
    this.hydrateAdjustFormFromSelection();
  },

  onRevertHistoryItem(index) {
    const history = this.getSelectedShapeHistory();
    const item = history[index];
    if (!item || !Number.isFinite(item.fullIndex)) {
      return;
    }
    const targetIdx = item.fullIndex;
    while (this.operationHistoryCursor > targetIdx) {
      this.globalUndo();
    }
    while (this.operationHistoryCursor < targetIdx) {
      this.globalRedo();
    }
  },

  /** 撤销所有步骤，回到初始场景 */
  onRevertHistoryToStart() {
    while (this.operationHistoryCursor >= 0) {
      this.globalUndo();
    }
  },

  /** 重做所有步骤，回到最新状态 */
  onRevertHistoryToEnd() {
    const log = Array.isArray(this.sceneOperationHistory) ? this.sceneOperationHistory : [];
    const lastIdx = log.length - 1;
    while (this.operationHistoryCursor < lastIdx) {
      this.globalRedo();
    }
  },

  getSelectedShapeHistory() {
    const log = Array.isArray(this.sceneOperationHistory) ? this.sceneOperationHistory : [];
    const withIndex = log.map((item, fullIndex) => ({ ...item, fullIndex }));
    if (this.selectedMeshNames.length === 0) {
      return withIndex;
    }
    if (this.selectedMeshNames.length === 1) {
      const name = this.selectedMeshNames[0];
      return withIndex.filter((entry) => operationEntryAffectsShape(entry, name));
    }
    return [];
  },

  rememberExportPreset() {
    this.lastExportFormat = this.exportImageFormat;
    this.lastExportQuality = this.exportImageQuality;
  },

  applyLastExportPreset() {
    if (this.lastExportFormat) {
      this.exportImageFormat = this.lastExportFormat;
    }
    if (this.lastExportQuality) {
      this.exportImageQuality = this.lastExportQuality;
    }
  },

  onSideDockResizeStart(event) {
    const startX = event.clientX;
    const startW = this.sideDockWidth;
    const onMove = (e) => {
      const delta = startX - e.clientX;
      this.sideDockWidth = Math.min(480, Math.max(200, startW + delta));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  },

  initTouchViewport(canvas) {
    if (!canvas || this._touchViewportBound) {
      return;
    }
    this._touchViewportBound = true;
    let lastDist = 0;
    canvas.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length === 2) {
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          lastDist = Math.hypot(dx, dy);
        }
      },
      { passive: true }
    );
    canvas.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches.length === 2 && this.camera && lastDist > 0) {
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const dist = Math.hypot(dx, dy);
          const ratio = lastDist / dist;
          this.camera.radius = Math.max(
            this.camera.lowerRadiusLimit ?? 0.5,
            Math.min(this.camera.upperRadiusLimit ?? 500, this.camera.radius * ratio)
          );
          lastDist = dist;
        }
      },
      { passive: true }
    );
  },

  ...playgroundRadialAxisPickMethods
};

export { ALIGN_MODES, CONSTRAINT_TYPES, OPERATION_TYPE_LABELS };
