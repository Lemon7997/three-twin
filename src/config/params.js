/**
 * 工艺参数定义（数值模型全部在仿真侧）
 * range: [min, max] 展示限幅；base 额定值；noise 仪表抖动；wobble 波动比例
 * 单位：温度 ℃ / 压力 MPa / 力 kN / 速度 % / 功率 kW
 */
export const PARAM_DEFS = {
  // 温度
  barrelTemp1: { name: '料筒温度 一段', unit: '℃', base: 228, range: [180, 260], noise: 0.12, decimals: 1 },
  barrelTemp2: { name: '料筒温度 二段', unit: '℃', base: 226, range: [180, 260], noise: 0.1, decimals: 1 },
  barrelTemp3: { name: '料筒温度 三段', unit: '℃', base: 220, range: [180, 260], noise: 0.1, decimals: 1 },
  moldTemp: { name: '模具温度', unit: '℃', base: 62, range: [30, 90], noise: 0.1, decimals: 1 },
  hydTemp: { name: '油温', unit: '℃', base: 42, range: [20, 65], noise: 0.05, decimals: 1 },
  // 压力 / 力
  injectionPressure: { name: '注射压力', unit: 'MPa', base: 0, range: [0, 140], noise: 0.5, decimals: 1, source: 'sim' },
  holdPressure: { name: '保压压力', unit: 'MPa', base: 0, range: [0, 90], noise: 0.3, decimals: 1, source: 'sim' },
  clampForce: { name: '锁模力', unit: 'kN', base: 0, range: [0, 1700], noise: 0, decimals: 0, source: 'sim' },
  meltAxialForce: { name: '熔体轴向力', unit: 'MPa', base: 0, range: [0, 80], noise: 0.4, decimals: 1, source: 'sim' },
  // 速度 / 运动
  clampingSpeed: { name: '开合模速度', unit: '%', base: 0, range: [0, 100], noise: 0.3, decimals: 0, source: 'sim' },
  screwSpeed: { name: '螺杆转速', unit: 'rpm', base: 0, range: [0, 220], noise: 0.05, decimals: 0, source: 'sim' },
  // 生产
  cycleCount: { name: '节拍计数', unit: '件', base: 0, range: [0, 999999], noise: 0, decimals: 0, source: 'sim' },
  goodRate: { name: '良品率', unit: '%', base: 97.5, range: [0, 100], noise: 0.05, decimals: 1, source: 'sim' },
  motorPower: { name: '实时功率', unit: 'kW', base: 18, range: [0, 45], noise: 0.25, decimals: 1 },
};

export const PARAM_GROUPS = [
  { title: '温度', icon: 'thermo', keys: ['barrelTemp1', 'barrelTemp2', 'barrelTemp3', 'moldTemp', 'hydTemp'] },
  { title: '压力 / 力', icon: 'gauge', keys: ['injectionPressure', 'holdPressure', 'clampForce', 'meltAxialForce'] },
  { title: '运动 / 能耗', icon: 'motor', keys: ['clampingSpeed', 'screwSpeed', 'motorPower'] },
];

/** 节拍倍速档位 */
export const SPEED_OPTIONS = [0.25, 0.5, 1, 2, 4];

/** 默认节拍（秒/件） */
export const CYCLE_SECONDS = 30;

/** 质量基准（良品率浮动中心值） */
export const QUALITY = { baseYield: 0.975 };