/** 全局撤销栈最大步数 */
export const MAX_GLOBAL_UNDO = 255;

/** 深拷贝 JSON 可序列化对象 */
export function deepCloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

/** 深拷贝自定义形状会话快照（嵌入全局快照） */
export function cloneCustomDrawSessionSnapshot(session) {
  if (!session) {
    return null;
  }
  return {
    subStep: session.subStep === "height" ? "height" : "plane",
    pendingX: Number(session.pendingX) || 0,
    pendingY: Number(session.pendingY) || 0,
    vertices: (session.vertices || []).map((p) => ({
      x: Number(p.x) || 0,
      y: Number(p.y) || 0,
      z: Number(p.z) || 0
    })),
    undoStack: (session.undoStack || []).map((s) => deepCloneJson(s)),
    redoStack: (session.redoStack || []).map((s) => deepCloneJson(s))
  };
}
