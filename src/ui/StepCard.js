import { PROCESS_STEPS } from '../config/process.js';
import { STEP_ACTUATORS } from '../config/parts.js';

/**
 * 当前工序卡片（随流程条移动的高亮小标签）：
 * 显示工序名 / 执行机构 / 剩余时间，让“当前在做什么”一眼可见
 */
export class StepCard {
  constructor(container) {
    this.el = container;
    this._cur = -1;
  }

  update(s) {
    if (!this.el || s.stepIndex === this._cur) return;
    this._cur = s.stepIndex;
    const step = PROCESS_STEPS[s.stepIndex];
    const acts = (STEP_ACTUATORS[step.id] || []).join(' · ');
    this.el.innerHTML = `<span class="sc-idx">${s.stepIndex + 1}/${PROCESS_STEPS.length}</span>
      <b>${step.name}</b><i>${step.en}</i><em>${acts}</em>`;
  }
}