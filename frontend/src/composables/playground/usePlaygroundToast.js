/**
 * Playground 顶部轻提示（3s 自动消失）
 * 路径: frontend/src/composables/playground/usePlaygroundToast.js
 */

export function playgroundToastData() {
  return {
    playgroundToasts: []
  };
}

export const playgroundToastMethods = {
  /**
   * @param {string} message
   * @param {'info'|'success'|'error'} [type]
   * @param {number} [durationMs]
   */
  showPlaygroundToast(message, type = "info", durationMs = 3000) {
    if (!message) {
      return;
    }
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    this.playgroundToasts = [...this.playgroundToasts, { id, message, type }];
    setTimeout(() => {
      this.playgroundToasts = this.playgroundToasts.filter((t) => t.id !== id);
    }, durationMs);
  }
};
