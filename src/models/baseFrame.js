import * as THREE from 'three';
import { Builder, HALF_PI } from './builder.js';

/**
 * 机架底座 baseFrame
 * 焊接钢结构：四向主梁 + 横梁 + 地脚垫板 + 调平螺栓 + 侧面检修封板 + 吊耳
 * 底部同样建模（平底 + 调平脚），满足全向完整要求
 */
export function createBaseFrame(materialLib, DIM) {
  const b = new Builder();
  const part = 'baseFrame';
  const { x0, x1, widthZ, baseY } = DIM.frame;
  const L = x1 - x0;
  const cx = (x0 + x1) / 2;
  const top = baseY;

  // 主纵梁（前后各一根）
  for (const z of [-widthZ / 2 + 0.08, widthZ / 2 - 0.08]) {
    b.box(part, 'baseDark', [L, 0.2, 0.14], [cx, top - 0.1, z]);
  }
  // 顶板
  b.box(part, 'bodyPaintDeep', [L, 0.025, widthZ], [cx, top - 0.0125, 0]);
  // 横梁
  const nRib = 9;
  for (let i = 0; i < nRib; i++) {
    const x = x0 + 0.25 + (i * (L - 0.5)) / (nRib - 1);
    b.box(part, 'baseDark', [0.12, 0.18, widthZ - 0.05], [x, top - 0.1, 0]);
  }
  // 地脚垫板 + 调平螺栓
  const footXs = [x0 + 0.35, x0 + L * 0.38, x0 + L * 0.66, x1 - 0.3];
  for (const fx of footXs) {
    for (const fz of [-widthZ / 2 + 0.2, widthZ / 2 - 0.2]) {
      b.box(part, 'steelDark', [0.26, 0.02, 0.26], [fx, 0.01, fz]);
      b.cyl(part, 'chrome', 0.018, 0.12, [fx, 0.08, fz]);
      b.cyl(part, 'baseDark', 0.03, 0.03, [fx, 0.145, fz]);
    }
  }
  // 侧面检修封板（正反两面）
  for (const z of [-widthZ / 2 + 0.02, widthZ / 2 - 0.02]) {
    b.box(part, 'bodyPaintDark', [L - 0.4, 0.16, 0.012], [cx, top - 0.1, z]);
  }
  // 吊耳
  for (const x of [x0 + 0.5, x1 - 0.5]) {
    b.box(part, 'safetyYellow', [0.12, 0.05, 0.03], [x, top + 0.02, -widthZ / 2 + 0.1]);
  }

  const { meshes } = b.build(materialLib, { name: 'baseFrame' });
  const group = new THREE.Group();
  group.name = 'baseFrame';
  group.userData.partId = part;
  meshes.forEach((m) => group.add(m.mesh));
  return { group, meshInfo: meshes };
}