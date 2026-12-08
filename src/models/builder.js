import * as THREE from 'three';
import { mergeGeometriesByPart } from './primitive.js';

/**
 * 全局 part 注册表：part 名 → 整数索引
 * 这个索引写进几何体的 aPart 顶点属性，shader 用它做“选中描边 / 未选中淡化”，
 * Raycaster 也用它把命中点映射回具体部件。
 */
export const PartIdRegistry = {
  map: new Map(),
  get(name) {
    if (!this.map.has(name)) this.map.set(name, this.map.size);
    return this.map.get(name);
  },
  nameOf(id) {
    for (const [k, v] of this.map) if (v === id) return k;
    return null;
  },
  all() {
    return [...this.map.keys()];
  },
};

/**
 * 公用：把一次建模中的多组图元落成 Mesh
 * 每个部件（part）按材质分别合并：{ part -> { material -> [ {geometry, matrix} ] } }
 * 材质相同的图元合并为 1 个 Mesh。
 */
export class Builder {
  constructor() {
    this.groups = {}; // part -> { material -> [{geometry, matrix, part}] }
    this.partOrder = [];
  }

  /** 预生成标准几何体缓存 */
  static geo(key, factory) {
    if (!Builder._cache[key]) Builder._cache[key] = factory();
    return Builder._cache[key];
  }
  static _cache = {};

  add(part, material, geometry, matrix) {
    if (!this.groups[part]) {
      this.groups[part] = {};
      this.partOrder.push(part);
    }
    if (!this.groups[part][material]) this.groups[part][material] = [];
    this.groups[part][material].push({ geometry, matrix: matrix || new THREE.Matrix4(), part: PartIdRegistry.get(part) });
  }

  /** 便捷：盒体 */
  box(part, material, size, pos, rot) {
    const g = Builder.geo(`box-${size.join('_')}`, () => new THREE.BoxGeometry(...size));
    const m = new THREE.Matrix4();
    if (rot) m.makeRotationFromEuler(new THREE.Euler(...rot));
    m.setPosition(...pos);
    this.add(part, material, g, m);
  }

  /** 便捷：圆柱（默认沿 Y，可旋转） */
  cyl(part, material, r, h, pos, rot, seg = 24) {
    const g = Builder.geo(`cyl-${r}-${h}-${seg}`, () => new THREE.CylinderGeometry(r, r, h, seg));
    const m = new THREE.Matrix4();
    if (rot) m.makeRotationFromEuler(new THREE.Euler(...rot));
    m.setPosition(...pos);
    this.add(part, material, g, m);
    return g;
  }

  /** 便捷：任意几何（可指定位置 / 旋转 / 缩放） */
  raw(part, material, geometry, pos, rot, scale) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    if (rot) q.setFromEuler(new THREE.Euler(...rot));
    m.compose(new THREE.Vector3(...(pos || [0, 0, 0])), q, new THREE.Vector3(...(scale || [1, 1, 1])));
    this.add(part, material, geometry, m);
  }

  /** 生成 Mesh 列表 */
  build(materialLib, { name = 'builder', castShadow = true, receiveShadow = true } = {}) {
    const meshes = [];
    for (const part of this.partOrder) {
      const byMat = this.groups[part];
      for (const [matName, items] of Object.entries(byMat)) {
        const geometry = mergeGeometriesByPart(items);
        const mat = materialLib.get(matName);
        const mesh = new THREE.Mesh(geometry, mat);
        mesh.name = `${name}:${part}:${matName}`;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = receiveShadow;
        mesh.userData.part = part;
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        meshes.push({ mesh, part, matName });
      }
    }
    return { meshes };
  }
}

export const HALF_PI = Math.PI / 2;