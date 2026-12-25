/**
 * Playground 全局撤销/重做与场景快照
 * 路径: frontend/src/composables/playground/usePlaygroundGlobalHistory.js
 */
import { Vector3, MeshBuilder } from "@babylonjs/core";
import {
  MAX_GLOBAL_UNDO,
  cloneCustomDrawSessionSnapshot,
  deepCloneJson
} from "../../utils/playgroundGlobalHistory.js";
import { customSolidBuildMultiFaceMesh } from "../../utils/customSolidMesh.js";
import { CUSTOM_SOLID_COPLANAR_TOLERANCE } from "../../constants/playgroundConstants.js";
import * as shapeMaterialUtil from "../../utils/shapeMaterial.js";
import { hexToColor3 } from "../../utils/colorUtils.js";

export function playgroundGlobalHistoryData() {
  return {
    globalUndoStack: [],
    globalRedoStack: [],
    globalHistoryLock: false
  };
}

export const playgroundGlobalHistoryMethods = {
};
