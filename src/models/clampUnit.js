import * as THREE from 'three';
import { buildPart } from './groupBuilder.js';
import { HALF_PI } from './builder.js';
import { solveToggle, applyToggleLinks, LINK } from './machine/kinematics.js';
import { registerActuator } from './actuatorRegistry.js';

/**
 * ============================================================
 * 锁模单元 clampUnit（卧式肘杆式）
 *   fixedPlaten 定模板 → tieBars 四导柱 + 后模板 → toggle 曲肘机构 + 锁模油缸
 *   movingPlaten 动模板（X 平移动画） → moldCore 公/母模芯 + 型腔 → ejector 顶针板
 *
 * 子件都在 clampRoot 局部坐标（原点=模板中心高度）。
 *  - 定模板 / 导柱 / 后模板 / 模具：世界 X 坐标直接写入
 *  - 动模板 / 顶针板 / 曲肘：局部坐标，由仿真进度驱动
 *  - 曲肘机构放在 y=+0.36 上方（真实肘杆式注塑机位于模板上边缘以上）
 * ============================================================
 */
export function createClampUnit(materialLib, DIM) {
  const C = DIM.clamp;
  const plateY = DIM.frame.baseY + C.plateH / 2 + 0.035;
  const { plateZ, plateT, plateH, tieBarY, tieBarZ, tieBarR } = C;

  const clampRoot = new THREE.Group();
  clampRoot.name = 'clampUnit';
  clampRoot.position.set(0, plateY, 0);
  // 总装壳体件：clampUnit / injectionUnit 作为可拾取的顶层部件标签
  clampRoot.userData.partId = 'clampUnit';
  clampRoot.userData.clampChild = false;

  const groups = [];
  const add = (g, partId, parent = clampRoot) => {
    g.name = g.name || partId;
    g.userData.partId = partId;
    g.userData.clampChild = true;
    parent.add(g);
    groups.push(g);
    return g;
  };

  const half = plateH / 2;
  const xFixed = C.fixedPlateX;
  const xRear = C.tieBarX1 + 0.09;
  const faceFixed = xFixed - plateT / 2;

  // ---------- 1. 定模板 fixedPlaten ----------
  {
    const items = [
      { mat: 'bodyPaint', type: 'box', size: [plateT, plateH, plateZ], pos: [xFixed, 0, 0] },
      // 加强筋（背板 / 上沿 / 下沿）
      { mat: 'bodyPaintDark', type: 'box', size: [plateT + 0.02, 0.1, plateZ - 0.08], pos: [xFixed, half - 0.05, 0] },
      { mat: 'bodyPaintDark', type: 'box', size: [plateT + 0.02, 0.1, plateZ - 0.08], pos: [xFixed, -half + 0.05, 0] },
      { mat: 'bodyPaintDark', type: 'box', size: [plateT + 0.02, plateH - 0.14, 0.09], pos: [xFixed, 0, plateZ / 2 - 0.05] },
      { mat: 'bodyPaintDark', type: 'box', size: [plateT + 0.02, plateH - 0.14, 0.09], pos: [xFixed, 0, -plateZ / 2 + 0.05] },
    ];
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) {
        items.push({ mat: 'steelDark', type: 'cyl', r: tieBarR + 0.05, h: plateT + 0.03, pos: [xFixed, sy * tieBarY, sz * tieBarZ], rot: [0, 0, HALF_PI], seg: 22 });
        items.push({ mat: 'steel', type: 'nut', r: tieBarR + 0.055, h: 0.05, pos: [xFixed + plateT / 2 + 0.03, sy * tieBarY, sz * tieBarZ], rot: [0, 0, HALF_PI] });
        items.push({ mat: 'steel', type: 'nut', r: tieBarR + 0.055, h: 0.05, pos: [xFixed - plateT / 2 - 0.03, sy * tieBarY, sz * tieBarZ], rot: [0, 0, HALF_PI] });
      }
    // 母模（型腔侧）：模座 + 模芯 + 型腔
    items.push({ mat: 'bodyPaintDeep', type: 'box', size: [0.08, 0.46, 0.46], pos: [faceFixed - 0.05, 0, 0] });
    items.push({ mat: 'steel', type: 'box', size: [0.12, 0.32, 0.32], pos: [faceFixed - 0.1, 0, 0] });
    items.push({ mat: 'chrome', type: 'cyl', r: 0.115, h: 0.005, pos: [faceFixed - 0.161, 0, 0], rot: [0, 0, HALF_PI], seg: 40 });
    // 导柱孔
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) items.push({ mat: 'brass', type: 'cyl', r: 0.026, h: 0.05, pos: [faceFixed - 0.08, sy * 0.19, sz * 0.19], rot: [0, 0, HALF_PI], seg: 14 });
    // 浇口套 + 定位环
    items.push({ mat: 'brass', type: 'cyl', r: 0.042, h: 0.13, pos: [faceFixed - 0.065, 0, 0], rot: [0, 0, HALF_PI], seg: 22 });
    items.push({ mat: 'steel', type: 'cyl', r: 0.06, h: 0.02, pos: [faceFixed - 0.13, 0, 0], rot: [0, 0, HALF_PI], seg: 26 });
    // 顶面品牌条
    items.push({ mat: 'accent', type: 'box', size: [plateT * 0.7, 0.02, 0.14], pos: [xFixed, half + 0.011, 0] });
    add(buildPart(materialLib, 'fixedPlaten', items), 'fixedPlaten');
  }

  // ---------- 2. 四导柱 tieBars + 后模板 ----------
  {
    const len = C.tieBarX1 + 0.16 - C.tieBarX0;
    const cx = (C.tieBarX0 + C.tieBarX1 + 0.16) / 2;
    const items = [];
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) items.push({ mat: 'chrome', type: 'cyl', r: tieBarR, h: len, pos: [cx, sy * tieBarY, sz * tieBarZ], rot: [0, 0, HALF_PI], seg: 26 });
    // 后模板（箱式铸造 + 减重孔）
    items.push({ mat: 'bodyPaintDark', type: 'box', size: [0.18, plateH, plateZ], pos: [xRear, 0, 0] });
    for (const sz of [-1, 1]) items.push({ mat: 'bodyPaintDeep', type: 'box', size: [0.16, 0.24, 0.16], pos: [xRear, 0.18, sz * 0.28] });
    items.push({ mat: 'bodyPaintDeep', type: 'box', size: [0.16, 0.24, 0.16], pos: [xRear, -0.18, 0] });
    // 加强筋
    for (const sz of [-1, 1]) items.push({ mat: 'bodyPaint', type: 'box', size: [0.05, plateH - 0.06, 0.06], pos: [xRear + 0.115, 0, sz * 0.3] });
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) items.push({ mat: 'steel', type: 'nut', r: tieBarR + 0.055, h: 0.06, pos: [xRear + 0.13, sy * tieBarY, sz * tieBarZ], rot: [0, 0, HALF_PI] });
    // 锁定螺母（调模）
    for (const sy of [-1, 1]) items.push({ mat: 'accentDeep', type: 'cyl', r: 0.1, h: 0.12, pos: [xRear + 0.2, sy * tieBarY, 0], rot: [0, 0, HALF_PI], seg: 24 });
    add(buildPart(materialLib, 'tieBars', items), 'tieBars');
  }

  // ---------- 3. 动模板 movingPlaten（局部坐标，原点=模板中心） ----------
  const movingPlaten = new THREE.Group();
  {
    const items = [
      { mat: 'bodyPaint', type: 'box', size: [plateT, plateH, plateZ], pos: [0, 0, 0] },
      { mat: 'bodyPaintDark', type: 'box', size: [plateT + 0.02, 0.1, plateZ - 0.08], pos: [0, half - 0.05, 0] },
      { mat: 'bodyPaintDark', type: 'box', size: [plateT + 0.02, 0.1, plateZ - 0.08], pos: [0, -half + 0.05, 0] },
      { mat: 'bodyPaintDark', type: 'box', size: [plateT + 0.02, plateH - 0.14, 0.09], pos: [0, 0, plateZ / 2 - 0.05] },
      { mat: 'bodyPaintDark', type: 'box', size: [plateT + 0.02, plateH - 0.14, 0.09], pos: [0, 0, -plateZ / 2 + 0.05] },
    ];
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) items.push({ mat: 'brass', type: 'cyl', r: tieBarR + 0.036, h: plateT + 0.05, pos: [0, sy * tieBarY, sz * tieBarZ], rot: [0, 0, HALF_PI], seg: 20 });
    // 公模（凸模）+ 模芯
    items.push({ mat: 'bodyPaintDeep', type: 'box', size: [0.08, 0.46, 0.46], pos: [plateT / 2 + 0.05, 0, 0] });
    items.push({ mat: 'steel', type: 'box', size: [0.14, 0.32, 0.32], pos: [plateT / 2 + 0.11, 0, 0] });
    items.push({ mat: 'chrome', type: 'cyl', r: 0.118, h: 0.14, pos: [plateT / 2 + 0.11, 0, 0], rot: [0, 0, HALF_PI], seg: 40 });
    items.push({ mat: 'steelDark', type: 'cyl', r: 0.06, h: 0.16, pos: [plateT / 2 + 0.11, 0, 0], rot: [0, 0, HALF_PI], seg: 26 });
    // 导柱套
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) items.push({ mat: 'brass', type: 'cyl', r: 0.03, h: 0.06, pos: [plateT / 2 + 0.02, sy * 0.19, sz * 0.19], rot: [0, 0, HALF_PI], seg: 14 });
    // 顶针孔板
    for (let i = 0; i < 5; i++) items.push({ mat: 'baseDark', type: 'cyl', r: 0.012, h: 0.03, pos: [-plateT / 2 - 0.012, (i - 2) * 0.11, 0], rot: [0, 0, HALF_PI], seg: 10 });
    // 后侧加强块 + 肘杆铰座
    items.push({ mat: 'steelDark', type: 'box', size: [0.09, 0.34, 0.36], pos: [-plateT / 2 - 0.045, 0.08, 0] });
    items.push({ mat: 'accent', type: 'box', size: [0.012, 0.04, plateZ * 0.8], pos: [-plateT / 2 - 0.002, -0.32, 0] });
    items.push({ mat: 'accent', type: 'box', size: [plateT * 0.7, 0.02, 0.14], pos: [0, half + 0.011, 0] });
    // 底部滑脚
    for (const sz of [-1, 1]) items.push({ mat: 'baseDark', type: 'box', size: [0.2, 0.06, 0.16], pos: [0, -half - 0.035, sz * 0.3] });
    const local = buildPart(materialLib, 'movingPlaten', items);
    local.children.forEach((c) => movingPlaten.add(c));
    movingPlaten.position.set(C.movingPlateX1, 0, 0);
    add(movingPlaten, 'movingPlaten');
    movingPlaten.userData.moving = true;
  }

  // ---------- 4. 曲肘机构 toggle（模板上边缘之上） ----------
  const toggle = new THREE.Group();
  {
    const yL = LINK.y;
    // 固定铰点 A：后模板上的铰座（相对 X = 后模板中心）
    const A = { x: 0, y: yL };
    const items = [
      // 后模板顶面铰座（两组，前后各一）
      { mat: 'steelDark', type: 'box', size: [0.16, 0.14, 0.5], pos: [A.x, yL, 0] },
      { mat: 'steel', type: 'cyl', r: 0.028, h: 0.52, pos: [A.x, yL, 0], rot: [HALF_PI, 0, 0], seg: 18 },
      // 油缸筒身（水平放置在模板上方，后端固定）
      { mat: 'bodyPaintDark', type: 'cyl', r: 0.085, h: 0.34, pos: [A.x - 0.3, yL, 0], rot: [0, 0, HALF_PI], seg: 28 },
      { mat: 'baseDark', type: 'cyl', r: 0.095, h: 0.04, pos: [A.x - 0.47, yL, 0], rot: [0, 0, HALF_PI], seg: 28 },
      { mat: 'accent', type: 'cyl', r: 0.088, h: 0.02, pos: [A.x - 0.13, yL, 0], rot: [0, 0, HALF_PI], seg: 28 },
    ];
    const body = buildPart(materialLib, 'toggle', items);
    body.children.forEach((c) => toggle.add(c));

    // 活塞杆（伸长：从油缸前端到十字头）
    const rod = buildPart(materialLib, 'toggle', [
      { mat: 'rod', type: 'cyl', r: 0.03, h: 1, pos: [0.5, 0, 0], rot: [0, 0, HALF_PI], seg: 16 },
    ]);
    rod.rotation.y = 0; // 后续用 scale.x 拉伸
    rod.name = 'toggle_pistonRod';
    toggle.add(rod);

    // 十字头
    const crossHead = buildPart(materialLib, 'toggle', [
      { mat: 'steel', type: 'box', size: [0.13, 0.2, 0.42], pos: [0, 0, 0] },
      { mat: 'accent', type: 'box', size: [0.04, 0.06, 0.44], pos: [0.0, 0.0, 0] },
      { mat: 'steel', type: 'cyl', r: 0.026, h: 0.5, pos: [0, 0, 0], rot: [HALF_PI, 0, 0], seg: 18 },
    ]);
    crossHead.name = 'toggle_crossHead';
    toggle.add(crossHead);

    // 长杆 A→C
    const lnAC = LINK.AC;
    const linkAC = new THREE.Group();
    {
      const m = buildPart(materialLib, 'toggle', [
        { mat: 'steel', type: 'box', size: [lnAC + 0.06, 0.07, 0.05], pos: [lnAC / 2, 0, 0] },
        { mat: 'bodyPaintDeep', type: 'box', size: [lnAC * 0.6, 0.075, 0.052], pos: [lnAC / 2, 0, 0] },
        { mat: 'chrome', type: 'cyl', r: 0.032, h: 0.1, pos: [0, 0, 0], rot: [HALF_PI, 0, 0], seg: 16 },
        { mat: 'chrome', type: 'cyl', r: 0.032, h: 0.1, pos: [lnAC, 0, 0], rot: [HALF_PI, 0, 0], seg: 16 },
      ]);
      m.children.forEach((c) => linkAC.add(c));
      linkAC.position.set(0, yL, 0);
      linkAC.name = 'toggle_link_A';
    }
    toggle.add(linkAC);

    // 短杆 B→C
    const lnCB = LINK.CB;
    const linkCB = new THREE.Group();
    {
      const m = buildPart(materialLib, 'toggle', [
        { mat: 'steel', type: 'box', size: [lnCB + 0.05, 0.065, 0.05], pos: [lnCB / 2, 0, 0] },
        { mat: 'chrome', type: 'cyl', r: 0.03, h: 0.1, pos: [0, 0, 0], rot: [HALF_PI, 0, 0], seg: 16 },
        { mat: 'chrome', type: 'cyl', r: 0.03, h: 0.1, pos: [lnCB, 0, 0], rot: [HALF_PI, 0, 0], seg: 16 },
      ]);
      m.children.forEach((c) => linkCB.add(c));
      linkCB.position.set(0, yL, 0);
      linkCB.name = 'toggle_link_B';
    }
    toggle.add(linkCB);

    // 三角肘板 C（knee）：A-C 水平夹角点 + C-D（C→D 水平指向 +X）+ B 处交叉
    const knee = new THREE.Group();
    knee.name = 'toggle_knee';
    const kneeMesh = buildPart(materialLib, 'toggle', [
      { mat: 'bodyPaintDeep', type: 'box', size: [0.18, 0.14, 0.06], pos: [-0.09, 0, 0] },
      { mat: 'bodyPaintDeep', type: 'box', size: [LINK.CD, 0.1, 0.06], pos: [LINK.CD / 2, 0, 0] },
      { mat: 'chrome', type: 'cyl', r: 0.046, h: 0.14, pos: [0, 0, 0], rot: [HALF_PI, 0, 0], seg: 18 },
      { mat: 'chrome', type: 'cyl', r: 0.04, h: 0.1, pos: [LINK.CD, 0, 0], rot: [HALF_PI, 0, 0], seg: 16 },
      { mat: 'accent', type: 'box', size: [0.05, 0.05, 0.062], pos: [LINK.CD * 0.5, 0, 0] },
    ]);
    kneeMesh.children.forEach((c) => knee.add(c));
    toggle.add(knee);

    toggle.userData = { knee, linkAC, linkCB, crossHead, rod, yL };
    add(toggle, 'toggle');
  }

  // ---------- 5. 模具型腔 moldCore（可剖切 / 透视查看） ----------
  // 型腔位于两半模贴合后的分型面处：x = 合模时动模背板 X - 0.085 ≈ 1.41
  const moldX = C.movingPlateX1 - plateT / 2 - 0.085;
  {
    const mx = moldX;
    const items = [
      // 型腔壳体（半透明，可看到内部冷却水路）
      { mat: 'moldCavity', type: 'box', size: [0.17, 0.34, 0.34], pos: [mx, 0, 0] },
      // 塑件轮廓（型腔内部）
      { mat: 'part', type: 'cyl', r: 0.108, h: 0.2, pos: [mx, 0, 0], rot: [0, 0, HALF_PI], seg: 28 },
    ];
    // 冷却水路（铜管蛇形，穿过模芯）
    for (let i = 0; i < 4; i++) {
      const z = -0.12 + i * 0.08;
      items.push({ mat: 'copper', type: 'cyl', r: 0.008, h: 0.4, pos: [mx, 0, z], rot: [0, 0, HALF_PI], seg: 8 });
    }
    for (const sx of [-1, 1]) items.push({ mat: 'copper', type: 'torus', r: 0.12, tube: 0.008, pos: [mx + sx * 0.085, 0, 0], rot: [0, HALF_PI, 0] });
    // 分型面（中缝）
    items.push({ mat: 'steelDark', type: 'box', size: [0.004, 0.34, 0.34], pos: [mx, 0, 0] });
    add(buildPart(materialLib, 'moldCore', items), 'moldCore');
  }

  // ---------- 6. 顶针板 ejector（局部坐标，随动模板移动） ----------
  const ejector = new THREE.Group();
  {
    const { plateZ: eZ, pinCount } = DIM.ejector;
    const items = [
      { mat: 'steel', type: 'box', size: [0.026, 0.4, eZ], pos: [0.03, 0, 0] },
      { mat: 'steel', type: 'box', size: [0.026, 0.4, eZ], pos: [0.07, 0, 0] },
      { mat: 'brass', type: 'cyl', r: 0.05, h: 0.04, pos: [0.0, 0, 0], rot: [0, 0, HALF_PI], seg: 18 },
    ];
    for (let i = 0; i < pinCount; i++) {
      items.push({ mat: 'chrome', type: 'cyl', r: 0.008, h: 0.36, pos: [0.24, (i - (pinCount - 1) / 2) * 0.11, 0], rot: [0, 0, HALF_PI], seg: 8 });
    }
    for (const sz of [-1, 1]) {
      items.push({ mat: 'rod', type: 'cyl', r: 0.014, h: 0.3, pos: [0.2, 0, sz * 0.23], rot: [0, 0, HALF_PI], seg: 10 });
      items.push({ mat: 'steelDark', type: 'tube', r: 0.026, h: 0.14, pos: [0.13, 0, sz * 0.19], rot: [0, 0, HALF_PI], seg: 14 });
      items.push({ mat: 'rubber', type: 'spring', r: 0.022, h: 0.16, coils: 8, pos: [0.2, 0, sz * 0.23], rot: [0, 0, HALF_PI] });
    }
    const local = buildPart(materialLib, 'ejector', items);
    local.children.forEach((c) => ejector.add(c));
    ejector.position.set(C.movingPlateX0 - 0.12, 0, 0);
    add(ejector, 'ejector');
  }

  const EJECT = { stroke: 0.16, gap: 0.13 };

  // 登记执行机构（供交互聚焦 / 传动联动使用）
  registerActuator('movingPlaten', movingPlaten);
  registerActuator('toggle', toggle);
  registerActuator('ejector', ejector);
  registerActuator('clampUnit', clampRoot);

  return {
    clampRoot,
    groups,
    plateY,
    movingPlaten,
    toggle,
    ejector,
    xClose: C.movingPlateX1,
    xOpen: C.movingPlateX0,
    plateT,
    ejectStroke: EJECT.stroke,
    ejectGap: EJECT.gap,
    moldX,
  };
}

/**
 * 把开合模进度映射到各活动件
 * @param {object} clamp createClampUnit 返回值
 * @param {number} t      合模进度 0(全开) .. 1(锁模死点)
 * @param {number} ejectT 顶出进度 0..1
 */
export function applyClampState(clamp, t, ejectT) {
  const C = clamp;
  const xP = C.xOpen + (C.xClose - C.xOpen) * t;
  C.movingPlaten.position.x = xP;

  // 曲肘：铰点 A 在后模板上，铰点 D 在动模板背面（局部 X 坐标，原点 = clampRoot）
  const xA = C.xClose + 0.09;
  const xD = xP - C.plateT / 2;
  const sol = solveToggle(xA, xD);
  applyToggleLinks(C.toggle, sol, xA);

  // 顶针板：贴动模板背面，顶出时沿 +X 推出（相对动模板局部坐标）
  const ejectorX = -C.plateT / 2 - C.ejectGap + (ejectT || 0) * C.ejectStroke;
  C.ejector.position.x = ejectorX;

  // 塑件（型腔内）位置：合模时两半模贴合，型腔中心位于分型面
  const mx = xP - C.plateT / 2 - 0.085;
  return { platenX: xP, sol, ejectorX, moldX: mx };
}