import { getPartInfo } from '../config/parts.js';
import { STEP_BY_ID, PROCESS_STEPS } from '../config/process.js';

/** 状态映射：部件所属工序 -> 当前是否动作中 */
function partState(info, snap) {
  if (!snap) return '待机';
  const inStep = info.step && STEP_BY_ID[info.step] ? STEP_BY_ID[info.step].id === snap.stepId : null;
  if (info.category === '物料') {
    return { inMold: '定型中（模具内）', eject: '顶出中', drop: '已脱模待取', robot: '机械手搬运中', conveyor: '在输送带上' }[snap.partStage] || '待机';
  }
  if (inStep) return `执行中（${snap.stepName} ${Math.round(snap.stepProgress * 100)}%）`;
  if (!info.step) return snap.paused ? '静态 · 已暂停' : '静态';
  return '待机';
}

/**
 * 悬浮面板总控：
 *  - update(snapshot, {selectedId})：每帧调用；内部做脏检查，只有变化才写 DOM
 *  - 面板元素在 index.html 中（轻量半透明），这里只负责数据绑定
 */
export class HUD {
  constructor(ui, { paramCards, stepFlow, control, onCloseSelect, onFocusSelect } = {}) {
    this.ui = ui;
    this.paramCards = paramCards;
    this.stepFlow = stepFlow;
    this.control = control;
    this._cache = new Map();
    this._selected = null;
    this.ui.selClose?.addEventListener('click', () => onCloseSelect?.());
    this.ui.selFocus?.addEventListener('click', () => this._selected && onFocusSelect?.(this._selected));
  }

  _set(el, key, val) {
    if (!el) return;
    if (this._cache.get(key) === val) return;
    this._cache.set(key, val);
    el.textContent = val;
  }

  _style(el, key, prop, val) {
    if (!el) return;
    const k = key + ':' + prop;
    if (this._cache.get(k) === val) return;
    this._cache.set(k, val);
    el.style[prop] = val;
  }

  update(s, { selectedId = null } = {}) {
    if (!s) return;
    const ui = this.ui;

    // —— 左上：状态
    this._set(ui.stepName, 'stepName', s.stepName);
    this._set(ui.stepEn, 'stepEn', s.stepEn);
    this._set(ui.stepNote, 'stepNote', PROCESS_STEPS[s.stepIndex]?.note || '');
    this._set(ui.stepTime, 'stepTime', `${s.stepElapsed.toFixed(1)} / ${s.stepDuration.toFixed(0)} s`);
    this._style(ui.stepBar, 'stepBar', 'transform', `scaleX(${s.stepProgress.toFixed(3)})`);
    this._style(ui.cycleBar, 'cycleBar', 'transform', `scaleX(${s.cycleProgress.toFixed(3)})`);
    this._set(ui.cycleTime, 'cycleTime', `${s.cycleTimeRemain.toFixed(1)} s`);
    this._set(ui.cycleCount, 'cycleCount', String(s.cycleCount));
    if (ui.statusDot) ui.statusDot.dataset.state = s.paused ? 'paused' : 'run';

    // —— 统计
    this._set(ui.statGood, 'statGood', `${s.goodCount} / ${s.totalProduced}`);
    this._set(ui.statYield, 'statYield', `${(s.quality * 100).toFixed(1)}%`);

    // —— 右上参数
    this.paramCards?.update(s.params, PROCESS_STEPS[s.stepIndex]?.params || []);

    // —— 左下流程
    this.stepFlow?.setCurrent(s.stepIndex);
    this.stepFlow?.setProgress(s.stepProgress);

    // —— 选中信息
    if (selectedId && selectedId !== this._selected) {
      this._selected = selectedId;
      const info = getPartInfo(selectedId);
      ui.selPanel?.classList.add('show');
      this._set(ui.selName, 'selName', info.name);
      this._set(ui.selCat, 'selCat', info.category);
      this._set(ui.selDesc, 'selDesc', info.desc);
      this._set(ui.selStep, 'selStep', info.step ? `工序：${STEP_BY_ID[info.step]?.name || info.step}` : '静态部件');
    } else if (!selectedId && this._selected) {
      this._selected = null;
      ui.selPanel?.classList.remove('show');
      this.stepFlow?.setHighlightStep(-1);
    }
    if (this._selected) {
      const info = getPartInfo(this._selected);
      const st = partState(info, s);
      this._set(ui.selState, 'selState', st);
      if (ui.selState) ui.selState.dataset.active = String(info.step === s.stepId);
      // 选中部件属于当前工序 → 流程条对应节点加脉冲
      this.stepFlow?.setHighlightStep(info.step && info.step === s.stepId ? s.stepIndex : -1);
    }
  }

  setFps(fps, qualityLevel) {
    this._set(this.ui.fps, 'fps', `${fps.toFixed(0)} FPS`);
    this._set(this.ui.quality, 'quality', qualityLevel);
  }
}