import * as THREE from 'three';
import { buildPart, helixGeometry } from './groupBuilder.js';
import { HALF_PI } from './builder.js';
import { registerActuator } from './actuatorRegistry.js';

/**
 * ============================================================
 * 注射单元 injectionUnit（料筒轴线沿 X，-X 为出料方向）
 *   barrel      料筒（剖切/透视时换半开壳，可看到内部）
 *   screw       螺杆：三段式螺棱 + 止逆环 + 尾轴（沿 X 平移动画、旋转塑化）
 *   heaterBands 6 段加热圈
 *   hopper      料斗
 *   nozzle      喷嘴（注射时贴靠模具浇口）
 *   hydTank     液压油箱 + 泵站
 *   driveTrain  伺服电机 + 减速机 + 同步带
 *   meltFront   熔料（料筒内料柱 + 模腔充填）
 * ============================================================
 */
export function createInjectionUnit(materialLib, DIM) {
  const I = DIM.injection;
  const axisY = I.barrelY;
  const groups = [];

  // 机筒根节点（局部原点 = 料筒轴线中段）
  const barrelRoot = new THREE.Group();
  barrelRoot.name = 'injectionUnit';
  barrelRoot.userData.partId = 'injectionUnit';
  barrelRoot.position.set(0, axisY, 0);

  const add = (g, partId) => {
    g.name = g.name || partId;
    g.userData.partId = partId;
    g.userData.injectChild = true;
    groups.push(g);
    return g;
  };

  // ---------- 料筒 barrel ----------
  let barrelShell;
  {
    const items = [
      { mat: 'steelDark', type: 'cyl', r: I.barrelR + 0.018, h: 0.05, pos: [I.barrelX + I.barrelL / 2 - 0.025, 0, 0], rot: [0, 0, HALF_PI], seg: 32 },
      { mat: 'steelDark', type: 'cyl', r: I.barrelR + 0.018, h: 0.05, pos: [I.barrelX - I.barrelL / 2 + 0.025, 0, 0], rot: [0, 0, HALF_PI], seg: 32 },
      { mat: 'bodyPaintDeep', type: 'box', size: [0.12, 0.24, 0.3], pos: [I.barrelX + 0.45, -0.2, 0] },
      { mat: 'bodyPaintDeep', type: 'box', size: [0.12, 0.24, 0.3], pos: [I.barrelX - 0.42, -0.2, 0] },
    ];
    // 料筒主体分三层（剖切时逐层剥离，像真实设备的“开盖”示意）：
    //   ① 保温罩 cover（外层，剖切时隐藏）
    //   ② 整壳 fullShell（平时外观，剖切时隐藏）
    //   ③ 剖切壳 halfShell（剖切时显示：下半圆壁，上方大开口露出螺杆）
    const cover = new THREE.Mesh(shellGeometry(I.barrelR + 0.06, 0.06, I.barrelL * 0.9, 1.1), materialLib.get('accentDeep'));
    cover.userData.part = 'barrel';
    cover.rotation.set(HALF_PI, 0, HALF_PI);
    cover.position.set(I.barrelX, 0, 0);
    barrelRoot.add(cover);
    const g = buildPart(materialLib, 'barrel', items);
    g.children.forEach((c) => barrelRoot.add(c));
    // 整壳：完整 360° 圆柱（平时外观）
    const fullShell = new THREE.Mesh(new THREE.CylinderGeometry(I.barrelR, I.barrelR, I.barrelL, 40, 1, true), materialLib.get('barrelShell'));
    fullShell.rotation.z = HALF_PI;
    fullShell.position.set(I.barrelX, 0, 0);
    fullShell.userData.part = 'barrel';
    barrelRoot.add(fullShell);
    // 剖切壳：θ∈[0,π] 的半圆筒（经 Rz90·Ry90 后开口朝上），前端 0.26 m 抬升 38°
    // —— 像打开了一扇“翻盖检修门”，镜头从上前方能看进料筒内部；
    //    抬起的翻盖内侧做成熔料膜（橙色），背后是被掀开的壁，而不是一条细缝
    const hatchLen = 0.26;
    const hatchAngle = THREE.MathUtils.degToRad(40);
    const halfShell = new THREE.Group();
    halfShell.name = 'barrelHalfShell';
    const lowerLen = I.barrelL - hatchLen;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(I.barrelR, I.barrelR, lowerLen, 40, 1, true, 0, Math.PI), materialLib.get('barrelCut'));
    lower.rotation.set(HALF_PI, 0, HALF_PI);
    lower.position.set(I.barrelX + hatchLen / 2, 0, 0);
    lower.userData.part = 'barrel';
    halfShell.add(lower);
    const flapPivot = new THREE.Group();
    flapPivot.position.set(I.barrelX - I.barrelL / 2 + hatchLen, 0, 0);
    flapPivot.rotation.z = hatchAngle; // 绕轴线抬高前端
    const flap = new THREE.Mesh(new THREE.CylinderGeometry(I.barrelR, I.barrelR, hatchLen, 40, 1, true, 0, Math.PI), materialLib.get('barrelCut'));
    flap.rotation.set(HALF_PI, 0, HALF_PI);
    flap.position.set(-hatchLen / 2, 0, 0);
    flap.userData.part = 'barrel';
    flapPivot.add(flap);
    // 翻盖内侧熔料膜（薄片，略小于壳半径）
    const meltInHatch = new THREE.Mesh(new THREE.PlaneGeometry(hatchLen * 0.92, I.barrelR * 1.5), materialLib.get('meltSoft'));
    meltInHatch.rotation.set(0, -HALF_PI, 0);
    meltInHatch.position.set(-0.004, I.barrelR * 0.35, 0);
    flapPivot.add(meltInHatch);
    halfShell.add(flapPivot);
    halfShell.visible = false;
    barrelRoot.add(halfShell);
    // 剖口端面的金属环带（壁厚截面，只在下半圆）
    const cutRims = new THREE.Group();
    cutRims.name = 'barrelCutRims';
    for (const sgn of [-1, 1]) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(I.barrelR - 0.007, I.barrelR, 32, 1, Math.PI, Math.PI),
        materialLib.get('steel')
      );
      ring.rotation.set(0, Math.PI, HALF_PI);
      ring.position.set(I.barrelX + sgn * (I.barrelL / 2 - 0.002), 0, 0);
      ring.userData.part = 'barrel';
      cutRims.add(ring);
    }
    cutRims.visible = false;
    barrelRoot.add(cutRims);
    barrelShell = { fullShell, halfShell, cover, cutRims };
    // 进料口
    const throat = buildPart(materialLib, 'barrel', [{ mat: 'baseDark', type: 'cyl', r: 0.05, h: 0.06, pos: [DIM.hopper.x, 0.1, 0], seg: 16 }]);
    throat.children.forEach((c) => barrelRoot.add(c));
    add(barrelRoot, 'barrel');
  }

  // ---------- 螺杆 screw（可动：X 平移 + 旋转） ----------
  const screw = new THREE.Group();
  {
    const { screwR, screwL } = I;
    const spin = new THREE.Group();
    const spinItems = [
      { mat: 'screwSteel', type: 'cyl', r: screwR * 0.6, h: screwL, pos: [0, 0, 0], rot: [0, 0, HALF_PI], seg: 24 },
      { mat: 'brass', type: 'cyl', r: screwR * 0.72, h: 0.05, pos: [-screwL / 2 + 0.025, 0, 0], rot: [0, 0, HALF_PI], seg: 24 },
      { mat: 'chrome', type: 'cyl', r: screwR * 0.5, h: 0.07, pos: [-screwL / 2 - 0.04, 0, 0], rot: [0, 0, HALF_PI], seg: 20 },
    ];
    // 三段螺棱
    const segs = [
      { len: 0.5, r: screwR, turns: 6, wire: 0.012, x: -0.45 }, // 加料段：大导程
      { len: 0.42, r: screwR * 0.96, turns: 7, wire: 0.011, x: 0.01 }, // 压缩段
      { len: 0.4, r: screwR * 0.92, turns: 10, wire: 0.009, x: 0.43 }, // 计量段：小导程
    ];
    for (const s of segs) {
      const geo = helixGeometry({ r: s.r, len: s.len, turns: s.turns, wire: s.wire, segPerTurn: 26 });
      spinItems.push({ mat: 'screwFlight', type: 'extrude', geometry: geo, pos: [s.x, 0, 0] });
    }
    const spinGroup = buildPart(materialLib, 'screw', spinItems);
    spinGroup.children.forEach((c) => spin.add(c));
    screw.add(spin);
    screw.userData.spin = spin;
    // 尾轴（与传动相连，不参与螺棱旋转视觉）
    const tail = buildPart(materialLib, 'screw', [{ mat: 'chrome', type: 'cyl', r: 0.035, h: 0.75, pos: [screwL / 2 + 0.37, 0, 0], rot: [0, 0, HALF_PI], seg: 16 }]);
    tail.children.forEach((c) => screw.add(c));
    screw.position.set(I.barrelX, axisY, 0);
    barrelRoot.add(add(screw, 'screw'));
  }

  // ---------- 加热圈 heaterBands ----------
  const heaterBands = new THREE.Group();
  {
    const items = [];
    const n = I.heaterCount;
    const span = I.barrelL * 0.76;
    for (let i = 0; i < n; i++) {
      const x = -span / 2 + (i + 0.5) * (span / n);
      items.push({ mat: 'heater', type: 'cyl', r: I.barrelR + 0.022, h: 0.068, pos: [x, 0, 0], rot: [0, 0, HALF_PI], seg: 28 });
      items.push({ mat: 'copper', type: 'box', size: [0.018, 0.028, 0.05], pos: [x, I.barrelR + 0.032, 0] });
      items.push({ mat: 'safetyYellow', type: 'box', size: [0.025, 0.035, 0.025], pos: [x, I.barrelR * 0.1, I.barrelR + 0.05] });
      // 热电偶
      items.push({ mat: 'chrome', type: 'cyl', r: 0.005, h: 0.07, pos: [x, -I.barrelR - 0.03, 0], seg: 6 });
    }
    const g = buildPart(materialLib, 'heaterBands', items);
    g.children.forEach((c) => heaterBands.add(c));
    heaterBands.position.set(I.barrelX, axisY, 0);
    barrelRoot.add(add(heaterBands, 'heaterBands'));
  }

  // ---------- 料斗 hopper ----------
  {
    const x = DIM.hopper.x;
    const items = [
      { mat: 'glass', type: 'cyl', rTop: 0.19, rBottom: 0.12, h: 0.34, pos: [x, 0.42, 0], seg: 28 },
      { mat: 'steel', type: 'cyl', r: 0.2, h: 0.03, pos: [x, 0.6, 0], seg: 28 },
      { mat: 'steelDark', type: 'cyl', r: 0.075, h: 0.1, pos: [x, 0.2, 0], seg: 18 },
    ];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const rr = 0.04 + (i % 3) * 0.035;
      items.push({ mat: 'pellet', type: 'sphere', r: 0.018, pos: [x + Math.cos(a) * rr, 0.36 + (i % 4) * 0.03, Math.sin(a) * rr], seg: 8 });
    }
    for (const sx of [-1, 1]) items.push({ mat: 'bodyPaintDeep', type: 'box', size: [0.03, 0.14, 0.03], pos: [x + sx * 0.16, 0.17, 0] });
    // 料斗盖（背面可见）
    items.push({ mat: 'bodyPaintDark', type: 'cyl', r: 0.21, h: 0.03, pos: [x, 0.62, 0], seg: 28 });
    barrelRoot.add(add(buildPart(materialLib, 'hopper', items), 'hopper'));
  }

  // ---------- 喷嘴 nozzle ----------
  let nozzleGroup;
  {
    const items = [
      { mat: 'brass', type: 'cyl', r: 0.05, h: 0.1, pos: [0, 0, 0], rot: [0, 0, HALF_PI], seg: 20 },
      { mat: 'copper', type: 'cyl', r: 0.022, h: 0.08, pos: [0.08, 0, 0], rot: [0, 0, HALF_PI], seg: 16 },
      { mat: 'steelDark', type: 'cyl', r: 0.072, h: 0.04, pos: [-0.065, 0, 0], rot: [0, 0, HALF_PI], seg: 20 },
    ];
    const g = buildPart(materialLib, 'nozzle', items);
    g.position.set(I.nozzleX, axisY, 0);
    const holder = new THREE.Group();
    holder.add(g);
    barrelRoot.add(holder);
    add(holder, 'nozzle');
    nozzleGroup = holder;
  }

  // ---------- 熔料（料筒内料柱 + 模腔充填） ----------
  const meltInBarrel = new THREE.Group();
  {
    // 熔料料柱做成半透明：剖切/内部透视时能透出螺杆螺纹；位置跟随螺杆头（见 twinModel.applyState）
    // 料柱直径取“料筒内径 − 螺杆根径”的一部分，长度约 3/4 料筒长
    const meltR = Math.max(0.02, (I.barrelR - 0.01 - I.screwR) * 0.62);
    const meltL = I.barrelL * 0.72;
    const m = buildPart(materialLib, 'meltFront', [{ mat: 'melt', type: 'cyl', r: meltR, h: meltL, pos: [0, 0, 0], rot: [0, 0, HALF_PI], seg: 18 }]);
    meltInBarrel.userData.partId = 'meltFront';
    m.children.forEach((c) => {
      c.material = materialLib.get('meltSoft');
      meltInBarrel.add(c);
    });
    // 初始贴住螺杆头（料筒前端），随螺杆位置前移/回退
    meltInBarrel.userData.baseX = I.barrelX + I.barrelL * 0.34;
    meltInBarrel.position.set(meltInBarrel.userData.baseX, axisY, 0);
    meltInBarrel.userData.meltKind = 'barrel';
    barrelRoot.add(meltInBarrel);
  }

  // ---------- 液压油箱 + 泵站 hydTank ----------
  {
    const items = [
      { mat: 'bodyPaintDeep', type: 'box', size: [I.hydTankL, 0.42, 0.62], pos: [0, -0.21, 0] },
      { mat: 'accent', type: 'box', size: [I.hydTankL * 0.6, 0.04, 0.01], pos: [0, -0.15, 0.315] },
      { mat: 'bodyPaintDark', type: 'cyl', r: 0.13, h: 0.34, pos: [0.2, 0.04, 0], rot: [0, 0, HALF_PI], seg: 24 },
      { mat: 'steel', type: 'cyl', r: 0.08, h: 0.16, pos: [-0.02, 0.04, 0], rot: [0, 0, HALF_PI], seg: 20 },
      { mat: 'steel', type: 'cyl', r: 0.06, h: 0.22, pos: [0.42, 0.13, -0.2], seg: 16 },
      { mat: 'steelDark', type: 'cyl', r: 0.03, h: 0.12, pos: [-0.42, 0.22, 0.15], seg: 12 },
      { mat: 'glass', type: 'cyl', r: 0.025, h: 0.12, pos: [0.42, -0.18, 0.318], rot: [HALF_PI, 0, 0], seg: 12 },
      { mat: 'baseDark', type: 'box', size: [I.hydTankL + 0.04, 0.03, 0.66], pos: [0, 0.012, 0] },
    ];
    const g = buildPart(materialLib, 'hydTank', items);
    g.position.set(I.hydTankX, I.hydTankY, 0);
    barrelRoot.add(add(g, 'hydTank'));
  }

  // ---------- 塑化驱动 + 同步带 driveTrain ----------
  let driveGroup;
  {
    const x = I.barrelX + I.barrelL / 2 + 0.5;
    const items = [
      { mat: 'baseDark', type: 'cyl', r: 0.14, h: 0.36, pos: [-0.16, 0, 0], rot: [0, 0, HALF_PI], seg: 28 },
      { mat: 'accent', type: 'cyl', r: 0.142, h: 0.05, pos: [-0.31, 0, 0], rot: [0, 0, HALF_PI], seg: 28 },
      { mat: 'bodyPaintDark', type: 'box', size: [0.2, 0.28, 0.28], pos: [0.08, 0, 0] },
      { mat: 'steelDark', type: 'cyl', r: 0.09, h: 0.1, pos: [0.2, 0, 0], rot: [0, 0, HALF_PI], seg: 20 },
      { mat: 'steel', type: 'cyl', r: 0.07, h: 0.05, pos: [-0.22, 0.18, 0.2], rot: [0, 0, HALF_PI], seg: 24 },
      { mat: 'steel', type: 'cyl', r: 0.1, h: 0.05, pos: [0.04, 0.18, 0.2], rot: [0, 0, HALF_PI], seg: 28 },
      { mat: 'bodyPaintDeep', type: 'box', size: [0.3, 0.5, 0.08], pos: [0.08, -0.25, -0.18] },
      // 减速机输出法兰 + 联轴器
      { mat: 'accentDeep', type: 'cyl', r: 0.1, h: 0.05, pos: [0.0, 0.06, -0.16], seg: 22 },
      { mat: 'chrome', type: 'cyl', r: 0.045, h: 0.1, pos: [-0.06, -0.1, 0.18], rot: [0, 0, HALF_PI], seg: 14 },
    ];
    const g = buildPart(materialLib, 'driveTrain', items);
    g.position.set(x, axisY + 0.1, 0);
    driveGroup = g;
    // 同步带（闭环）
    const belt = new THREE.Group();
    const shape = new THREE.Shape();
    shape.absarc(-0.22, 0.18, 0.08, Math.PI / 2, Math.PI * 1.5, false);
    shape.absarc(0.04, 0.18, 0.11, Math.PI * 1.5, Math.PI / 2, false);
    shape.closePath();
    const holeL = new THREE.Path();
    holeL.absarc(-0.22, 0.18, 0.062, 0, Math.PI * 2, true);
    shape.holes.push(holeL);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 24 });
    geo.translate(0, 0, -0.015);
    const mesh = new THREE.Mesh(geo, materialLib.get('belt'));
    mesh.userData.part = 'driveTrain';
    belt.add(mesh);
    belt.position.set(x + 0.02, axisY + 0.1, 0.2);
    belt.name = 'driveBelt';
    barrelRoot.add(add(g, 'driveTrain'));
    barrelRoot.add(belt);
    belt.userData.partId = 'driveTrain';
    belt.userData.injectChild = true;
    groups.push(belt);
    g.userData.belt = belt;
  }

  registerActuator('injectionUnit', barrelRoot);
  registerActuator('screw', screw);
  registerActuator('nozzle', nozzleGroup);
  return { barrelRoot, groups, screw, heaterBands, meltInBarrel, barrelShell, axisY, nozzleGroup: nozzleGroup, driveGroup: driveGroup };
}

/** 半圆柱壳（thetaStart 由 Y 轴 0 度起算，用于开盖展示） */
function shellGeometry(rOuter, thickness, len, thetaLength) {
  const rInner = rOuter - thickness;
  const thetaStart = Math.PI - thetaLength / 2; // 缺口居中朝 +Y：上方楔形开口
  const tuck = 0.16; // 两端向内折边（约 2 倍壁厚），剖口边缘呈实体金属断面而非纸片
  const rIn = rInner + tuck * 0.5;
  const geo = new THREE.CylinderGeometry(rOuter, rOuter, len, 32, 1, true, thetaStart, thetaLength);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < 0) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setX(i, x * (rIn / rOuter));
      pos.setZ(i, z * (rIn / rOuter));
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}