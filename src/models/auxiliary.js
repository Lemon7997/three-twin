import * as THREE from 'three';
import { buildPart } from './groupBuilder.js';
import { HALF_PI } from './builder.js';
import { registerActuator } from './actuatorRegistry.js';

/**
 * ============================================================
 * 辅助设备：机械手 robot / 输送带 conveyor / 管线 piping / 线缆桥架 cableTray / 塑件 part
 * ============================================================
 */
export function createAux(materialLib, DIM) {
  const groups = [];
  const add = (g, partId) => {
    g.name = partId;
    g.userData.partId = partId;
    groups.push(g);
    return g;
  };
  const baseY = DIM.frame.baseY;

  // ---------- 取件机械手 robot（直角坐标三轴） ----------
  // 机器人站在操作侧（+Z），横梁沿 X 方向跨在设备上方，手臂沿 Z 进出模区
  const robot = new THREE.Group();
  const parts = {};
  {
    const [bx, bz] = DIM.robot.base;
    // 立柱 + 底座
    const col = buildPart(materialLib, 'robot', [
      { mat: 'baseDark', type: 'box', size: [0.42, 0.06, 0.42], pos: [bx, 0.03, bz] },
      { mat: 'bodyPaintDeep', type: 'box', size: [0.22, 1.62, 0.22], pos: [bx, 0.87, bz] },
      { mat: 'accent', type: 'box', size: [0.24, 0.05, 0.24], pos: [bx, 1.62, bz] },
      // 横梁
      { mat: 'steel', type: 'box', size: [2.9, 0.14, 0.14], pos: [bx + 0.7, 1.78, bz] },
      // 横梁导轨
      { mat: 'chrome', type: 'cyl', r: 0.02, h: 2.9, pos: [bx + 0.7, 1.72, bz + 0.08], rot: [0, 0, HALF_PI], seg: 12 },
      // 电气柜
      { mat: 'bodyPaintDark', type: 'box', size: [0.2, 0.1, 0.02], pos: [bx, 1.55, bz + 0.12] },
    ]);
    col.children.forEach((c) => robot.add(c));
    parts.column = col;

    // 横向滑台（沿 X 移动）
    const carriage = new THREE.Group();
    const carMesh = buildPart(materialLib, 'robot', [
      { mat: 'safetyYellow', type: 'box', size: [0.3, 0.22, 0.3], pos: [0, 0, 0] },
      { mat: 'steelDark', type: 'box', size: [0.22, 0.06, 0.22], pos: [0, -0.13, 0] },
    ]);
    carMesh.children.forEach((c) => carriage.add(c));
    carriage.position.set(bx, 1.66, bz);
    robot.add(carriage);

    // 手臂（在滑台内，沿 Z 伸缩 + 沿 Y 升降）
    const arm = new THREE.Group();
    const armMesh = buildPart(materialLib, 'robot', [
      { mat: 'chrome', type: 'box', size: [0.07, 0.07, 0.9], pos: [0, 0, -0.45] },
      // 手腕
      { mat: 'bodyPaintDark', type: 'cyl', r: 0.06, h: 0.14, pos: [0, -0.06, -0.9], seg: 16 },
    ]);
    armMesh.children.forEach((c) => arm.add(c));
    // 吸盘夹具（沿 Z 朝向下的吸盘阵列）
    const gripper = new THREE.Group();
    const gripMesh = buildPart(materialLib, 'robot', [
      { mat: 'steel', type: 'box', size: [0.2, 0.03, 0.2], pos: [0, -0.14, -0.9] },
      { mat: 'rubber', type: 'cyl', r: 0.02, h: 0.03, pos: [0.05, -0.17, -0.86], seg: 8 },
      { mat: 'rubber', type: 'cyl', r: 0.02, h: 0.03, pos: [-0.05, -0.17, -0.86], seg: 8 },
      { mat: 'rubber', type: 'cyl', r: 0.02, h: 0.03, pos: [0.05, -0.17, -0.94], seg: 8 },
      { mat: 'rubber', type: 'cyl', r: 0.02, h: 0.03, pos: [-0.05, -0.17, -0.94], seg: 8 },
    ]);
    gripMesh.children.forEach((c) => gripper.add(c));
    arm.add(gripper);
    carriage.add(arm);

    robot.userData.refs = { carriage, arm, gripper, base: [bx, 1.66, bz] };
    add(robot, 'robot');
  }

  // ---------- 输送带 conveyor ----------
  const conveyor = new THREE.Group();
  {
    const cz = DIM.robot.base[1] - 0.42; // 输送带位置（机械手前方）
    const y = 0.72;
    const items = [
      { mat: 'conveyorBelt', type: 'box', size: [3.2, 0.02, 0.34], pos: [0.55, y, cz] },
      { mat: 'steel', type: 'box', size: [3.2, 0.1, 0.03], pos: [0.55, y - 0.06, cz + 0.17] },
      { mat: 'steel', type: 'box', size: [3.2, 0.1, 0.03], pos: [0.55, y - 0.06, cz - 0.17] },
    ];
    // 支撑腿
    for (const x of [-0.9, 0.55, 2.0]) {
      for (const sz of [-1, 1]) items.push({ mat: 'steelDark', type: 'box', size: [0.05, y - 0.02, 0.05], pos: [x, y / 2 - 0.02, cz + sz * 0.15] });
    }
    // 驱动电机 + 辊轮
    items.push({ mat: 'baseDark', type: 'cyl', r: 0.09, h: 0.34, pos: [-1.12, y - 0.05, cz], rot: [HALF_PI, 0, 0], seg: 20 });
    for (let i = 0; i < 9; i++) items.push({ mat: 'chrome', type: 'cyl', r: 0.03, h: 0.34, pos: [-0.8 + i * 0.34, y - 0.04, cz], rot: [HALF_PI, 0, 0], seg: 12 });
    const conv = buildPart(materialLib, 'conveyor', items);
    conv.children.forEach((c) => conveyor.add(c));
    add(conveyor, 'conveyor');
  }

  // ---------- 管线 piping（液压 / 气动 / 冷却） ----------
  const piping = new THREE.Group();
  {
    const items = [];
    // 液压高压管：泵站 -> 锁模油缸（沿机架侧面 Z+）
    const hydPoints = [
      [DIM.injection.hydTankX + 0.3, DIM.injection.hydTankY + 0.2, 0.32],
      [-1.4, 1.32, 0.36],
      [-0.2, 1.36, 0.4],
      [0.9, 1.14, 0.4],
      [2.1, 0.94, 0.32],
      [2.32, 0.94, 0.16],
    ];
    items.push({ mat: 'hydraulic', type: 'pipe', pts: hydPoints, r: 0.018 });
    // 液压回油管（较细、走下方）
    const retPoints = [
      [DIM.injection.hydTankX + 0.3, 0.7, -0.3],
      [-1.0, 0.42, -0.42],
      [1.2, 0.36, -0.46],
      [2.2, 0.3, -0.34],
    ];
    items.push({ mat: 'hydraulic', type: 'pipe', pts: retPoints, r: 0.012 });
    // 气动：储气罐 -> 机械手夹爪
    const [rbx, , rbz] = DIM.robot.base;
    const airPoints = [
      [-2.6, 0.4, 0.55],
      [-2.6, 1.5, 0.6],
      [-0.6, 1.9, 0.62],
      [rbx, 1.86, rbz + 0.16],
      [rbx, 1.6, rbz + 0.12],
    ];
    items.push({ mat: 'pneumatic', type: 'pipe', pts: airPoints, r: 0.012 });
    // 储气罐
    items.push({ mat: 'bodyPaint', type: 'cyl', r: 0.12, h: 0.5, pos: [-2.6, 0.42, 0.62], seg: 20 });
    // 冷却水：模温机 -> 模具（进水 / 回水双管）
    const coolIn = [
      [-0.2, 0.42, -0.5],
      [0.6, 0.42, -0.52],
      [1.4, 0.6, -0.4],
      [1.62, 1.0, -0.22],
    ];
    const coolOut = coolIn.map(([x, y, z]) => [x + 0.02, y - 0.06, z - 0.05]);
    items.push({ mat: 'cooling', type: 'pipe', pts: coolIn, r: 0.012 });
    items.push({ mat: 'cooling', type: 'pipe', pts: coolOut, r: 0.012 });
    // 模温机
    items.push({ mat: 'bodyPaint', type: 'box', size: [0.5, 0.6, 0.42], pos: [-0.42, 0.48, -0.62] });
    items.push({ mat: 'accent', type: 'box', size: [0.4, 0.06, 0.01], pos: [-0.42, 0.62, -0.41] });
    const p = buildPart(materialLib, 'piping', items);
    p.children.forEach((c) => piping.add(c));
    add(piping, 'piping');
  }

  // ---------- 线缆桥架 cableTray ----------
  const tray = new THREE.Group();
  {
    const items = [];
    const z = -DIM.frame.widthZ / 2 - 0.12;
    const x0 = -2.6;
    const x1 = 2.3;
    const y = 0.3;
    // 桥架底板 + 两侧边板
    items.push({ mat: 'tray', type: 'box', size: [x1 - x0, 0.012, 0.2], pos: [(x0 + x1) / 2, y, z] });
    for (const sz of [-1, 1]) items.push({ mat: 'tray', type: 'box', size: [x1 - x0, 0.05, 0.01], pos: [(x0 + x1) / 2, y + 0.025, z + sz * 0.1] });
    // 梯形托臂
    for (const x of [-2.2, -1.2, -0.2, 0.8, 1.8]) {
      items.push({ mat: 'tray', type: 'box', size: [0.04, 0.28, 0.04], pos: [x, y - 0.14, z + 0.06] });
      items.push({ mat: 'tray', type: 'box', size: [0.04, 0.04, 0.22], pos: [x, y - 0.01, z] });
    }
    // 线缆（多股）
    const cableColors = ['cable', 'cable', 'cable'];
    cableColors.forEach((m, i) => {
      items.push({ mat: m, type: 'cyl', r: 0.016, h: x1 - x0 - 0.1, pos: [(x0 + x1) / 2, y + 0.03, z - 0.06 + i * 0.055], rot: [0, 0, HALF_PI], seg: 10 });
    });
    // 竖直桥架到机械手电气柜
    items.push({ mat: 'tray', type: 'box', size: [0.14, 1.4, 0.012], pos: [DIM.robot.base[0], 1.0, z + 0.1] });
    const g = buildPart(materialLib, 'cableTray', items);
    g.children.forEach((c) => tray.add(c));
    add(tray, 'cableTray');
  }

  // ---------- 地面 / 工位标线 floor ----------
  const floor = new THREE.Group();
  {
    const mat = materialLib.get('baseDark');
    const geo = new THREE.PlaneGeometry(24, 24);
    const ground = new THREE.Mesh(geo, mat);
    ground.rotation.x = -HALF_PI;
    ground.position.y = 0;
    ground.receiveShadow = true;
    ground.userData.part = 'floor';
    floor.add(ground);
    // 工位标线（青蓝框）
    const lineMat = new THREE.MeshBasicMaterial({ color: 0x00b8d4, transparent: true, opacity: 0.55 });
    const mk = (w, d, x, z) => {
      const shape = new THREE.PlaneGeometry(w, d);
      const m = new THREE.Mesh(shape, lineMat);
      m.rotation.x = -HALF_PI;
      m.position.set(x, 0.002, z);
      floor.add(m);
    };
    const L = 5.7;
    const W = 2.3;
    const cx = -0.15;
    const t = 0.035;
    mk(L, t, cx, W / 2);
    mk(L, t, cx, -W / 2);
    mk(t, W, cx - L / 2, 0);
    mk(t, W, cx + L / 2, 0);
    // 安全黄线（设备区外围）
    const yellow = new THREE.MeshBasicMaterial({ color: 0xf2b705, transparent: true, opacity: 0.5 });
    const y1 = new THREE.Mesh(new THREE.PlaneGeometry(L + 1.2, 0.03), yellow);
    y1.rotation.x = -HALF_PI;
    y1.position.set(cx, 0.002, W / 2 + 0.5);
    floor.add(y1);
    add(floor, 'floor');
  }

  registerActuator('robot', robot);
  registerActuator('conveyor', conveyor);
  registerActuator('piping', piping);
  return { auxGroups: groups, robot, conveyor, piping, tray, floor };
}