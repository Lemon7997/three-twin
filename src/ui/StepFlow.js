import { PROCESS_STEPS } from '../config/process.js';

/**
 * 工序流程条（左下）
 *  - 高亮当前工序；跑过的工序打勾（本循环内）
 *  - 点击任意工序 → onJump(index)
 *  - 移动端可横向滚动
 */
export class StepFlow {
  constructor(container, { onJump } = {}) {
    this.root = container;
    this.onJump = onJump;
    this.current = -1;
    this._build();
  }

  _build() {
    this.root.innerHTML = '';
    this.items = PROCESS_STEPS.map((s, i) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'flow-step';
      el.innerHTML = `
        <span class="fs-idx">${i + 1}</span>
        <span class="fs-name">${s.name}</span>
        <span class="fs-dur">${s.duration}s</span>
        <span class="fs-progress"><i></i></span>`;
      el.title = s.note;
      el.addEventListener('click', () => this.onJump?.(i));
      this.root.appendChild(el);
      if (i < PROCESS_STEPS.length - 1) {
        const arrow = document.createElement('span');
        arrow.className = 'flow-arrow';
        arrow.textContent = '›';
        this.root.appendChild(arrow);
      }
      return { el, bar: el.querySelector('.fs-progress i') };
    });
  }

  setCurrent(index) {
    if (index === this.current) return;
    this.current = index;
    this.items.forEach((it, i) => {
      it.el.classList.toggle('active', i === index);
      it.el.classList.toggle('done', i < index);
    });
  }

  setProgress(p) {
    const it = this.items[this.current];
    if (it) it.bar.style.transform = `scaleX(${Math.min(1, p).toFixed(3)})`;
  }

  /** 选中部件所属工序高亮（-1 清除） */
  setHighlightStep(index) {
    if (this._hl === index) return;
    this._hl = index;
    this.items.forEach((it, i) => it.el.classList.toggle('linked', i === index));
  }

  /** 跳转后清除已完成标记（重新计时） */
  resetProgressMarks() {
    this.items.forEach((it) => {
      it.el.classList.remove('done');
      it.bar.style.transform = 'scaleX(0)';
    });
  }
}