/**
 * 事件总线：仿真模块与场景/UI 之间的唯一通信通道
 *  - 单向：simulation -> （state / cycle 事件）-> scene & ui
 *  - 反向：ui / interaction -> （command 方法调用）-> simulation
 */
export class EventBus {
  constructor() {
    this._handlers = new Map();
  }

  on(type, fn) {
    if (!this._handlers.has(type)) this._handlers.set(type, new Set());
    this._handlers.get(type).add(fn);
    return () => this.off(type, fn);
  }

  off(type, fn) {
    this._handlers.get(type)?.delete(fn);
  }

  emit(type, payload) {
    const set = this._handlers.get(type);
    if (!set) return;
    for (const fn of set) {
      try {
        fn(payload);
      } catch (err) {
        console.error(`[EventBus] handler error for "${type}"`, err);
      }
    }
  }

  clear() {
    this._handlers.clear();
  }
}