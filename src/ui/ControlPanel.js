import { SPEED_OPTIONS } from '../config/params.js';

/**
 * 控制面板（右下）：倍速 / 暂停 / 单步 / 循环 / 复位视角 + 显示模式开关
 * 只发 intent 给 App，不直接调用仿真或场景（解耦）
 */
export class ControlPanel {
  constructor(ui, handlers) {
    this.ui = ui;
    this.h = handlers;
    this.speed = 1;
    this.paused = false;
    this.loop = true;
    this._bind();
  }

  _bind() {
    const { ui, h } = this;
    for (const btn of ui.speedBtns) {
      const s = Number(btn.dataset.speed);
      btn.addEventListener('click', () => {
        this.speed = s;
        this._sync();
        h.onSpeed?.(s);
      });
    }
    ui.btnPause?.addEventListener('click', () => h.onPause?.());
    ui.btnStep?.addEventListener('click', () => h.onStep?.());
    ui.btnLoop?.addEventListener('click', () => h.onLoop?.());
    ui.btnReset?.addEventListener('click', () => h.onResetView?.());
    ui.btnOverview?.addEventListener('click', () => h.onOverview?.());
    ui.toggleXray?.addEventListener('change', () => h.onXray?.(ui.toggleXray.checked));
    ui.toggleCutaway?.addEventListener('change', () => h.onCutaway?.(ui.toggleCutaway.checked));
    ui.toggleExplode?.addEventListener('change', () => {
      const on = ui.toggleExplode.checked;
      ui.explodeRange.disabled = !on;
      h.onExplode?.(on ? Number(ui.explodeRange.value) : 0);
    });
    ui.explodeRange?.addEventListener('change', () => {
      // 滑块松手时若开关未开，自动打开爆炸视图（避免“拖了没反应”）
      if (Number(ui.explodeRange.value) > 0.01 && ui.toggleExplode && !ui.toggleExplode.checked) {
        ui.toggleExplode.checked = true;
        h.onExplode?.(Number(ui.explodeRange.value));
      }
    });
    ui.explodeRange?.addEventListener('input', () => {
      const v = Number(ui.explodeRange.value);
      ui.explodeVal.textContent = Math.round(v * 100) + '%';
      h.onExplode?.(ui.toggleExplode.checked ? v : 0);
    });
    this._sync();
  }

  /** 根据仿真控制状态刷新按钮外观 */
  syncControl({ paused, speed, loop, singleStep }) {
    if (typeof speed === 'number') this.speed = speed;
    if (typeof paused === 'boolean') this.paused = paused;
    if (typeof loop === 'boolean') this.loop = loop;
    if (singleStep !== undefined) this.singleStep = singleStep;
    this._sync();
  }

  _sync() {
    const { ui } = this;
    for (const b of ui.speedBtns) b.classList.toggle('on', Number(b.dataset.speed) === this.speed);
    if (ui.btnPause) {
      ui.btnPause.classList.toggle('on', this.paused);
      ui.btnPause.querySelector('.btn-label').textContent = this.paused ? '继续' : '暂停';
      ui.btnPause.querySelector('.btn-icon').textContent = this.paused ? '▶' : '❚❚';
    }
    if (ui.btnLoop) ui.btnLoop.classList.toggle('on', this.loop);
    if (ui.btnStep) ui.btnStep.classList.toggle('on', !!this.singleStep);
  }
}