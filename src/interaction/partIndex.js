import * as THREE from 'three';

/**
 * 部件索引：
 *  - partId -> 渲染 Group（按 Group userData.partId）
 *  - partId -> 包围盒中心（用于拾取后的信息定位）
 */
export function buildPartIndex(root) {
  const index = new Map();
  root.traverse((o) => {
    const pid = o.userData.partId;
    if (pid && o.isGroup && !index.has(pid)) index.set(pid, o);
  });
  return index;
}

export function findGroupByPart(root, partId) {
  if (root.userData.partId === partId) return root;
  let found = null;
  root.traverse((o) => {
    if (!found && o.isGroup && o.userData.partId === partId) found = o;
  });
  return found;
}

export function centerOf(group) {
  const box = new THREE.Box3().setFromObject(group);
  return box.isEmpty() ? null : box.getCenter(new THREE.Vector3());
}