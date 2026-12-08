import * as THREE from 'three';
import { buildPart } from './groupBuilder.js';
import { HALF_PI } from './builder.js';
import { registerActuator } from './actuatorRegistry.js';

/**
 * 塑件 part（可动）：从动模腔脱出 → 落到模外 → 被机械手吸住放到输送带
 */
export function createPart(materialLib, DIM) {
  const part = new THREE.Group();
  part.name = 'part';
  part.userData.partId = 'part';
  // 杯形塑件（筒身 + 外翻边 + 底部加强筋），按模腔 0.44 m 见方近似
  const items = [
    { mat: 'part', type: 'cyl', rTop: 0.15, rBottom: 0.12, h: 0.34, pos: [0, 0, 0], seg: 32 },
    { mat: 'part', type: 'torus', r: 0.15, tube: 0.012, pos: [0, 0.17, 0], rot: [HALF_PI, 0, 0], seg: 40 },
    { mat: 'part', type: 'cyl', r: 0.12, h: 0.02, pos: [0, -0.17, 0], seg: 28 },
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    items.push({ mat: 'part', type: 'box', size: [0.02, 0.03, 0.09], pos: [Math.cos(a) * 0.07, -0.185, Math.sin(a) * 0.07], rot: [0, -a, 0] });
  }
  const mesh = buildPart(materialLib, 'part', items);
  mesh.children.forEach((c) => part.add(c));
  part.visible = false;
  registerActuator('part', part);
  return part;
}