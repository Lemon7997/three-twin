import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * ============================================================
 * 几何合并：同一部件（part）+ 同一材质的所有图元 → 1 个 BufferGeometry
 *  1) 通过 matrix 把各图元烘焙到局部坐标
 *  2) 统一属性集合（position / normal / uv + aPart 顶点属性）
 *  3) mergeGeometries 合并，减少 draw call
 * aPart = 部件索引（整数），供拾取与描边高亮 shader 使用
 * ============================================================ */

const ATTRS = ['position', 'normal', 'uv'];

export function mergeGeometriesByPart(items) {
  const partIds = [...new Set(items.map((it) => it.part ?? 0))];
  const prepared = items.map((it) => {
    const g = it.geometry.index ? it.geometry.toNonIndexed() : it.geometry.clone();
    // 统一属性（mergeGeometries 要求属性集合完全一致）
    for (const key of Object.keys(g.attributes)) {
      if (!ATTRS.includes(key)) g.deleteAttribute(key);
    }
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(it.matrix);
    const count = g.attributes.position.count;
    const pid = typeof it.part === 'number' ? it.part : partIds.indexOf(it.part);
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(count).fill(pid), 1));
    g.morphAttributes = {};
    g.clearGroups();
    return g;
  });
  const merged = mergeGeometries(prepared, false);
  prepared.forEach((g) => g.dispose());
  if (!merged) throw new Error('mergeGeometriesByPart failed');
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

export function partIdsFromItems(items) {
  return [...new Set(items.map((it) => it.part))];
}