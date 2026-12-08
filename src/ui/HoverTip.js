import { getPartInfo } from '../config/parts.js';

/**
 * 悬停提示：跟随鼠标显示部件名称 + 类别
 * 只在悬停部件变化时改文本，移动时只改 transform（避免重排）
 */
export class HoverTip {
  constructor(el) {
    this.el = el;
    this.current = null;
    this._x = 0;
    this._y = 0;
    this._raf = 0;
  }

  set(partId, evt, moveOnly = false) {
    if (evt) {
      this._x = evt.clientX;
      this._y = evt.clientY;
    }
    if (partId !== this.current && !moveOnly) {
      this.current = partId;
      if (!partId) {
        this.el.classList.remove('show');
        return;
      }
      const info = getPartInfo(partId);
      this.el.innerHTML = `<b>${info.name}</b><em>${info.category}</em>`;
      this.el.classList.add('show');
    }
    if (!this._raf) {
      this._raf = requestAnimationFrame(() => {
        this._raf = 0;
        this.el.style.transform = `translate3d(${this._x + 14}px, ${this._y + 14}px, 0)`;
      });
    }
  }
}