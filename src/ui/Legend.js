import { LEGEND } from '../config/theme.js';

/** 图例（右下）：配色说明，来自 config/theme.js LEGEND（改配置即改图例） */
export function renderLegend(container) {
  if (!container) return;
  container.innerHTML = '';
  for (const item of LEGEND) {
    const li = document.createElement('div');
    li.className = 'legend-item';
    const hex = '#' + item.color.toString(16).padStart(6, '0');
    li.innerHTML = `<i style="background:${hex}"></i><span>${item.label}</span>`;
    container.appendChild(li);
  }
}