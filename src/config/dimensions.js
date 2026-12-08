/**
 * 尺寸配置（单位：米）。所有建模以这里为唯一真源。
 * 参照：卧式液压肘杆注塑机，锁模力 1600 kN，整机长约 5.4 m、高约 2.2 m。
 */
export const DIM = {
  // 地面坐标系：X = 开合模方向（注射单元在 -X，锁模单元在 +X），Y = 竖直，Z = 前后
  // —— 底座 / 机架
  frame: {
    baseY: 0.16, // 底座上表面高度
    widthZ: 1.5, // 底座宽度（Z）
    x0: -2.75, // 底座起点
    x1: 2.45, // 底座终点
  },
  // —— 锁模单元（clampUnit）
  clamp: {
    plateZ: 1.02, // 模板尺寸（Z）
    plateT: 0.11, // 模板厚度（X）
    fixedPlateX: 1.95, // 定模板中心 X
    movingPlateX0: 0.62, // 动模板中心 X（开模止点）
    movingPlateX1: 1.55, // 动模板中心 X（合模位置）
    plateH: 0.98,
    tieBarY: 0.33, // 导柱相对模板中心 ±Y
    tieBarZ: 0.4, // 导柱相对模板中心 ±Z
    tieBarR: 0.048,
    tieBarX0: 0.3,
    tieBarX1: 2.35,
    toggleCenterY: 0.86, // 肘杆机构中心高度
  },
  // —— 注射单元（injectionUnit）
  injection: {
    // 长度量级参照真实 160 t 注塑机：螺杆 Ø40 mm、长径比约 20 → 料筒长约 1.2 m
    // （配置入口 barrelL 保留为“机身级”总长，料筒自身长度为 barrelLen）
    barrelX: -1.35, // 料筒中心 X
    barrelL: 1.2, // 料筒（含螺杆计量段）长度（X）
    barrelR: 0.085, // 料筒外半径
    barrelY: 0.86, // 料筒轴线高度
    nozBodyR: 0.034, // 喷嘴体半径（加热圈由此向外凸出）
    nozBodyLen: 0.3, // 喷嘴体长度
    nozzleX: -0.55, // 喷嘴端
    screwR: 0.058,
    screwL: 1.15,
    heaterCount: 6,
    hydTankX: -2.3,
    hydTankY: 0.8,
    hydTankL: 1.1,
  },
  // —— 顶出 & 取件
  ejector: { plateY0: 0.5, plateThick: 0.025, plateZ: 0.62, pinCount: 5 },
  robot: { base: [-1.72, 1.28], height: 1.5, reach: 1.45 },
  // —— 进料
  hopper: { x: -2.0, y: 1.42, r: 0.16, h: 0.42 },
};

/** 相机与裁剪面（匹配场景尺度） */
export const CAMERA = {
  fov: 42,
  near: 0.05,
  far: 120,
  initial: { pos: [5.6, 3.4, 6.2], target: [0.1, 0.95, 0] },
  minDistance: 1.2,
  maxDistance: 18,
  minPolar: 0.18, // 不能钻到地面以下 / 顶部
  maxPolar: Math.PI * 0.49,
  panLimit: 9,
};

/** 基础渲染常量（阴影尺寸/像素比由 config/quality.js 的档位覆盖） */
export const RENDER = {
  pixelRatioCap: 2,
  shadowMapSize: 2048,
  toneMappingExposure: 1.05,
  targetFps: 60,
};

/** 预设机位（复位 / 视角按钮） */
export const CAMERA_PRESETS = {
  overview: { pos: CAMERA.initial.pos, target: CAMERA.initial.target, label: '总览' },
  clampSide: { pos: [2.2, 1.5, 4.4], target: [1.2, 0.95, 0], label: '锁模侧' },
  injectSide: { pos: [-3.4, 1.8, 3.4], target: [-1.35, 0.95, 0], label: '注射侧' },
  backTop: { pos: [-4.5, 4.2, -5.0], target: [0, 0.9, 0], label: '背面' },
};