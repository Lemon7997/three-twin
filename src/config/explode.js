import { PROCESS_STEPS } from './process.js';

/** 爆炸视图：部件 -> 世界坐标方向（乘以爆炸系数） */
export const EXPLODE_VECTORS = {
  movingPlaten: [0.9, 0, 0],
  toggle: [-0.7, 0.25, 0],
  ejector: [1.5, 0, 0],
  screw: [0, 1.5, 0],
  heaterBands: [0, 1.05, 0],
  hopper: [0, 1.25, 0],
  hydTank: [-0.7, -0.45, 0],
  driveTrain: [0, 1.05, 0.6],
  robot: [0.3, 0.9, 1.2],
  piping: [0, 0, 1.5],
  cableTray: [0, 0, -1.5],
  safety: [0, 0, 1.1],
  conveyor: [0.6, 0.6, 1.4],
  injectionUnit: [0, 0.5, 0],
  clampUnit: [0, 0.3, 0],
};
export const EXPLODE_FACTOR = 0.6;

/** 工序顺序（用于 UI 流程条 & 跳转） */
export const STEP_ORDER = PROCESS_STEPS.map((s) => s.id);
export const STEP_BY_ID = Object.fromEntries(PROCESS_STEPS.map((s) => [s.id, s]));