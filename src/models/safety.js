import * as THREE from 'three';
import { buildPart } from './groupBuilder.js';
import { HALF_PI } from './builder.js';
import { registerActuator } from './actuatorRegistry.js';

/**
 * ============================================================
 * 安全防护 safety：模区护栏 + 安全门（带联锁）+ 安全光栅 + 警示牌
 * 安全门随“开模→顶出→取件”打开，其余时间关闭；光栅光束随门状态切换
 * ============================================================
 */
export function createSafety(materialLib, DIM) {
  const safety = new THREE.Group();
  safety.name = 'safety';
  safety.userData.partId = 'safety';
  const zFront = DIM.frame.widthZ / 2 + 0.55;
  const zBack = -DIM.frame.widthZ / 2 - 0.45;
  const x0 = -0.6;
  const x1 = 2.45;

  const items = [];
  // —— 护栏立柱（管式护栏，前后两排）
  const postXs = [-0.6, 0.1, 0.8, 1.5, 2.2];
  for (const px of postXs) {
    items.push({ mat: 'safetyYellow', type: 'cyl', r: 0.026, h: 1.1, pos: [px, 0.55, zFront], seg: 12 });
    items.push({ mat: 'safetyYellow', type: 'cyl', r: 0.026, h: 1.1, pos: [px, 0.55, zBack], seg: 12 });
    items.push({ mat: 'baseDark', type: 'box', size: [0.12, 0.02, 0.12], pos: [px, 0.01, zFront] });
    items.push({ mat: 'baseDark', type: 'box', size: [0.12, 0.02, 0.12], pos: [px, 0.01, zBack] });
  }
  // 上下横杆（后排完整、前排中间留门）
  for (const y of [0.5, 1.0]) {
    items.push({ mat: 'safetyYellow', type: 'cyl', r: 0.02, h: x1 - x0, pos: [(x0 + x1) / 2, y, zBack], rot: [0, 0, HALF_PI], seg: 12 });
  }
  for (const y of [0.5, 1.0]) {
    items.push({ mat: 'safetyYellow', type: 'cyl', r: 0.02, h: 0.7, pos: [-0.25, y, zFront], rot: [0, 0, HALF_PI], seg: 12 });
    items.push({ mat: 'safetyYellow', type: 'cyl', r: 0.02, h: 0.25, pos: [2.325, y, zFront], rot: [0, 0, HALF_PI], seg: 12 });
  }
  // 侧面封板（左侧）
  for (const y of [0.4, 0.8]) {
    items.push({ mat: 'safetyYellow', type: 'cyl', r: 0.02, h: zFront - zBack, pos: [x0, y, (zFront + zBack) / 2], rot: [HALF_PI, 0, 0], seg: 12 });
  }
  // 警示牌
  items.push({ mat: 'safetyRed', type: 'box', size: [0.3, 0.2, 0.01], pos: [0.1, 1.2, zBack - 0.02] });
  items.push({ mat: 'safetyYellow', type: 'box', size: [0.22, 0.03, 0.012], pos: [0.1, 1.16, zBack - 0.022] });
  // 光栅立柱（左右两根，位于安全门口）
  for (const gx of [0.55, 1.85]) {
    for (const gy of [0, 1]) {
      items.push({ mat: 'safetyYellow', type: 'box', size: [0.06, 0.8, 0.06], pos: [gx, 0.4 + gy * 0.8, zFront - 0.18] });
    }
  }
  const frameMesh = buildPart(materialLib, 'safety', items);
  frameMesh.children.forEach((c) => safety.add(c));

  // 光栅光束（可切换透明度）
  const beams = new THREE.Group();
  const beamMat = materialLib.get('lightCurtain');
  for (let i = 0; i < 8; i++) {
    const g = new THREE.CylinderGeometry(0.004, 0.004, 1.3, 6, 1, true);
    const m = new THREE.Mesh(g, beamMat);
    m.rotation.z = HALF_PI;
    m.position.set(1.2, 0.12 + i * 0.16, zFront - 0.18);
    m.userData.part = 'safety';
    m.userData.beam = true;
    beams.add(m);
  }
  safety.add(beams);

  // 安全门（玻璃 + 边框，滑移/旋转开合）
  const door = new THREE.Group();
  const doorItems = [
    { mat: 'safetyGlass', type: 'box', size: [0.44, 0.86, 0.01], pos: [0, 0, 0] },
    { mat: 'safetyYellow', type: 'box', size: [0.46, 0.04, 0.03], pos: [0, 0.45, 0] },
    { mat: 'safetyYellow', type: 'box', size: [0.46, 0.04, 0.03], pos: [0, -0.45, 0] },
    { mat: 'safetyYellow', type: 'box', size: [0.04, 0.9, 0.03], pos: [-0.22, 0, 0] },
    { mat: 'safetyYellow', type: 'box', size: [0.04, 0.9, 0.03], pos: [0.22, 0, 0] },
  ];
  const doorMesh = buildPart(materialLib, 'safety', doorItems);
  doorMesh.children.forEach((c) => door.add(c));
  // 门铰链轴在左侧
  const hinge = new THREE.Group();
  hinge.position.set(0.55, 0.72, zFront);
  door.position.set(0.23, 0, 0);
  hinge.add(door);
  safety.add(hinge);

  registerActuator('safety', safety);
  return { group: safety, beams, door: hinge, doorBaseY: 0.72 };
}