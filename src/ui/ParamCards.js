import { PARAM_DEFS, PARAM_GROUPS } from '../config/params.js';

/**
 * 工艺参数卡片（右上）
 *  - 按 PARAM_GROUPS 分组渲染，键值缓存：仅当显示文本变化时才写 DOM
 *  - 数值条宽度按 range 归一化
 *  - 当前工序相关的参数高亮（PROCESS_STEPS[i].params）
 */
export class ParamCards {
  constructor(container) {
    this.root = container;
    this.cells = new Map();
    this._last = new Map();
    this._render();
  }

  _render() {
    const frag = document.createDocumentFragment();
    for (const g of PARAM_GROUPS) {
      const section = document.createElement('div');
      section.className = 'param-group';
      const h = document.createElement('div');
      h.className = 'param-group-title';
      h.innerHTML = `<span class="g-icon ${g.icon}"></span>${g.title}`;
      section.appendChild(h);
      for (const key of g.keys) {
        const def = PARAM_DEFS[key];
        if (!def) continue;
        const row = document.createElement('div');
        row.className = 'param-row';
        row.dataset.key = key;
        row.innerHTML = `
          <div class="p-label">${def.name}</div>
          <div class="p-value"><span class="num">--</span><span class="unit">${def.unit}</span></div>
          <div class="p-bar"><i></i></div>`;
        section.appendChild(row);
        this.cells.set(key, {
          row,
          num: row.querySelector('.num'),
          bar: row.querySelector('.p-bar i'),
        });
      }
      frag.appendChild(section);
    }
    this.root.innerHTML = '';
    this.root.appendChild(frag);
  }

  /** @param {object} params 仿真参数快照 @param {string[]} activeKeys 当前工序高亮参数 */
  update(params, activeKeys = []) {
    const active = new Set(activeKeys);
    for (const [key, cell] of this.cells) {
      const def = PARAM_DEFS[key];
      const v = params[key];
      if (typeof v !== 'number' || Number.isNaN(v)) continue;
      const text = v.toFixed(def.decimals ?? 1);
      if (this._last.get(key) === text) continue;
      this._last.set(key, text);
      cell.num.textContent = text;
      const [lo, hi] = def.range || [0, 1];
      const k = Math.min(1, Math.max(0, (v - lo) / Math.max(1e-6, hi - lo)));
      cell.bar.style.transform = `scaleX(${k.toFixed(3)})`;
    }
    // 高亮（数量少，直接切换 class）
    for (const [key, cell] of this.cells) {
      const on = active.has(key);
      if (cell.row.classList.contains('active') !== on) cell.row.classList.toggle('active', on);
    }
  }
}