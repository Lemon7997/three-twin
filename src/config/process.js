import { CYCLE_SECONDS } from './params.js';

/**
 * 工序配置（严格按注塑成型工艺顺序）
 * 更换设备/工艺时，只需改 steps 数组以及 models 中对应的执行机构
 *
 * id       工序标识（与 simulation 中 _updateContinuous 的分支对应）
 * duration 持续时间（秒 @1x）
 * targets  本工序驱动的执行机构（models/machine 中的 Group，用于选中联动 & 高亮）
 * params   参数卡片中高亮的工艺量
 */
export const PROCESS_STEPS = [
  {
    id: 'clamp',
    name: '合模',
    en: 'Mold Clamp',
    duration: 4,
    targets: ['movingPlaten', 'toggle', 'tieBars', 'safety'],
    params: ['clampingSpeed', 'clampForce'],
    note: '动模板沿导柱推进，双曲肘伸直放大锁模力，安全门联锁关闭。',
  },
  {
    id: 'inject',
    name: '注射',
    en: 'Injection',
    duration: 4,
    targets: ['screw', 'nozzle', 'barrel', 'heaterBands', 'meltFront'],
    params: ['injectionPressure', 'barrelTemp1', 'meltAxialForce'],
    note: '喷嘴贴合浇口，螺杆轴向推进，把塑化好的熔体注入模腔。',
  },
  {
    id: 'hold',
    name: '保压',
    en: 'Holding',
    duration: 4,
    targets: ['screw', 'moldCore'],
    params: ['holdPressure', 'injectionPressure'],
    note: '螺杆保持压位，补偿塑件冷却收缩带来的体积损失。',
  },
  {
    id: 'cool',
    name: '冷却',
    en: 'Cooling',
    duration: 8,
    targets: ['moldCore', 'piping'],
    params: ['moldTemp', 'screwSpeed'],
    note: '模具冷却水道带走热量，塑件定型；同时螺杆旋转塑化、储料回抽。',
  },
  {
    id: 'open',
    name: '开模',
    en: 'Mold Open',
    duration: 3,
    targets: ['movingPlaten', 'toggle', 'safety'],
    params: ['clampingSpeed'],
    note: '锁模力卸载，曲肘机构收缩，动模板后退分离公母模。',
  },
  {
    id: 'eject',
    name: '顶出',
    en: 'Ejection',
    duration: 3,
    targets: ['ejector', 'part'],
    params: ['ejectSpeed'],
    note: '顶针板前进（弹簧阻尼加减速），顶针把塑件推出型腔。',
  },
  {
    id: 'pick',
    name: '取件',
    en: 'Taking Out',
    duration: 4,
    targets: ['robot', 'conveyor', 'part'],
    params: ['robotSpeed'],
    note: '机械手横移伸入模区，吸附取件后后撤、放到输送带。',
  },
];

/** 由工序时长校验节拍 */
export const TOTAL_SECONDS = PROCESS_STEPS.reduce((s, x) => s + x.duration, 0);
if (Math.abs(TOTAL_SECONDS - CYCLE_SECONDS) > 0.01) {
  // 允许不一致，但给出提示，便于改配置后自查
  console.warn(`[config] 工序时长合计 ${TOTAL_SECONDS}s 与 CYCLE_SECONDS ${CYCLE_SECONDS}s 不一致`);
}

/** 工序 id → 工序定义（HUD / 选中面板用于显示“所属工序”） */
export const STEP_BY_ID = Object.fromEntries(PROCESS_STEPS.map((s) => [s.id, s]));

/** 设备 / 产线展示信息 */
export const MACHINE_INFO = {
  name: '海豚 ZH-160T 卧式注塑机 · 3 号产线',
  type: '液压肘杆式注塑成型机',
  tonnage: '160 t',
  screw: 'Ø45 mm · L/D 22',
  shot: '320 g',
  description: '锁模单元 + 注射单元 + 取件机械手 + 输送带的完整成型单元',
};

/** 相机聚焦偏移方向（相对包围盒中心，单位为包围盒尺寸倍数） */
export const FOCUS_DIRECTION = [0.85, 0.55, 0.9];