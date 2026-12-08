import * as THREE from 'three';
import { Builder } from './builder.js';

/**
 * 把“图元列表”构建为 Group。每个图元：
 * { mat, type, ... }，type ∈ box|cyl|nut|spring|torus|tube|extrude|sphere|pipe
 * 图元都带 part（默认取函数入参），最终按 part + 材质合并为少数 Mesh。
 */
export function buildPart(materialLib, part, items, opts = {}) {
  const b = new Builder();
  for (const it of items) {
    const p = it.part || part;
    const mat = it.mat || 'steel';
    const geo = createGeo(it);
    b.raw(p, mat, geo, it.pos, it.rot, it.scale);
  }
  const { meshes } = b.build(materialLib, { name: part, ...opts });
  const group = new THREE.Group();
  group.name = part;
  meshes.forEach((m) => group.add(m.mesh));
  return group;
}

function createGeo(it) {
  switch (it.type) {
    case 'box':
      return new THREE.BoxGeometry(...it.size);
    case 'cyl':
      return new THREE.CylinderGeometry(it.rTop ?? it.r, it.rBottom ?? it.r, it.h, it.seg ?? 20, 1, !!it.open);
    case 'pipe':
      return pipeGeometry(it.pts, it.r ?? 0.016);
    case 'nut':
      return new THREE.CylinderGeometry(it.r, it.r, it.h, 6);
    case 'sphere':
      return new THREE.SphereGeometry(it.r, it.seg ?? 16, Math.round((it.seg ?? 16) * 0.7));
    case 'torus':
      return new THREE.TorusGeometry(it.r, it.tube ?? 0.01, it.radial ?? 10, it.seg ?? 40, it.arc ?? Math.PI * 2);
    case 'tube':
      return new THREE.CylinderGeometry(it.r, it.r, it.h, it.seg ?? 16, 1, true);
    case 'spring':
      return coilGeometry(it.r, it.h, it.coils ?? 7);
    case 'helix':
      return helixGeometry({ r: it.r, len: it.h, pitch: it.pitch ?? 0.05, turns: it.turns, wire: it.wire ?? 0.008 });
    case 'extrude':
      return it.geometry;
    default:
      return new THREE.BoxGeometry(0.1, 0.1, 0.1);
  }
}

/** 折弯管线：CatmullRom 采样 + 平行传输坐标系扫掠（半径统一，拐弯不会压扁） */
export function pipeGeometry(pts, r = 0.016, radial = 10, samples = 12) {
  // 过滤非法点（NaN / undefined），并对重复相邻点去重，避免 CatmullRom 求值崩溃
  const raw = (pts || [])
    .map((p) => new THREE.Vector3(p?.[0], p?.[1], p?.[2]))
    .filter((v) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z));
  const clean = raw.filter((v, i) => i === 0 || v.distanceToSquared(raw[i - 1]) > 1e-8);
  let path = clean;
  if (path.length === 1) path = [clean[0].clone().add(new THREE.Vector3(0, -0.001, 0)), clean[0].clone()];
  if (path.length < 2) {
    // 退化输入：返回一个极小的圆柱占位，绝不抛出
    return new THREE.CylinderGeometry(r, r, 0.001, radial);
  }
  const curve = new THREE.CatmullRomCurve3(path, false, 'catmullrom', 0.4);
  const N = samples * Math.max(1, path.length - 1);
  const P = curve.getSpacedPoints(N);
  const T = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)];
    const b = P[Math.min(P.length - 1, i + 1)];
    T.push(new THREE.Vector3().subVectors(b, a).normalize());
  }
  const Nrm = [Math.abs(T[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(T[0]).normalize() : new THREE.Vector3(1, 0, 0).cross(T[0]).normalize()];
  for (let i = 1; i < P.length; i++) {
    const prev = Nrm[i - 1];
    const n = prev.clone().sub(T[i].clone().multiplyScalar(prev.dot(T[i]))).normalize();
    Nrm.push(n);
  }
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i < P.length; i++) {
    const n = Nrm[i];
    const bn = new THREE.Vector3().crossVectors(T[i], n).normalize();
    for (let j = 0; j <= radial; j++) {
      const ang = (j / radial) * Math.PI * 2;
      const dir = n.clone().multiplyScalar(Math.cos(ang)).addScaledVector(bn, Math.sin(ang));
      pos.push(P[i].x + dir.x * r, P[i].y + dir.y * r, P[i].z + dir.z * r);
      nor.push(dir.x, dir.y, dir.z);
      uv.push(i / P.length, j / radial);
    }
  }
  for (let i = 0; i < P.length - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  // 端盖
  for (const [pi, dir] of [
    [0, -1],
    [P.length - 1, 1],
  ]) {
    const center = pos.length / 3;
    pos.push(P[pi].x, P[pi].y, P[pi].z);
    nor.push(T[pi].x * dir, T[pi].y * dir, T[pi].z * dir);
    uv.push(0, 0);
    const base = pi * (radial + 1);
    for (let j = 0; j < radial; j++) {
      if (dir < 0) idx.push(center, base + j, base + j + 1);
      else idx.push(center, base + j + 1, base + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** 螺旋弹簧几何（沿 Y 轴，高度 h，匝数 coils） */
export function coilGeometry(r, h, coils = 7, wire = 0.004) {
  const seg = coils * 24;
  const pts = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * coils * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * r, -h / 2 + (i / seg) * h, Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, seg, wire, 6, false);
}

/** 长螺旋线（螺杆棱 / 加热圈）：沿 X 轴，长度 len，节距 pitch */
export function helixGeometry({ r, len, pitch = 0.05, turns, wire = 0.008, segPerTurn = 36 }) {
  const t = turns ?? Math.max(1, Math.round(len / pitch));
  const seg = Math.round(t * segPerTurn);
  const pts = [];
  for (let i = 0; i <= seg; i++) {
    const k = i / seg;
    const a = k * t * Math.PI * 2;
    pts.push(new THREE.Vector3(-len / 2 + k * len, Math.cos(a) * r, Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, seg, wire, 6, false);
}