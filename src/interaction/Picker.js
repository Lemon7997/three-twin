/**
 * ============================================================
 * 交互层：Raycaster 拾取 + 悬停提示
 *  - 网格顶点属性 aPart（来自 primitive.js 的合并几何）直接给出部件索引，
 *    因此合并后的静态几何也能“逐部件”命中，且 O(1) 查询。
 *  - 点击空白 → 取消选中；点击部件 → 回调 onSelect(partId)
 *  - 用 pointerdown/pointerup 位移阈值区分“点击”和“拖拽旋转”
 * ============================================================ */
import * as THREE from 'three';
import { PartIdRegistry } from '../models/builder.js';

export class Picker {
  constructor(sceneManager, model, { onSelect, onHover } = {}) {
    this.sm = sceneManager;
    this.model = model;
    this.onSelect = onSelect;
    this.onHover = onHover;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-10, -10);
    this._down = null;
    this._lastPick = 0;
    this._lastHovered = null;
    this.selectedId = null;
    this.enabled = true;

    const el = this.sm.renderer.domElement;
    this._el = el;
    this._onPointerDown = (e) => {
      this._down = { x: e.clientX, y: e.clientY, t: performance.now(), button: e.button };
    };
    this._onPointerUp = (e) => {
      const d = this._down;
      this._down = null;
      if (!this.enabled || !d || d.button !== 0) return;
      const dist = Math.hypot(e.clientX - d.x, e.clientY - d.y);
      if (dist > 5 || performance.now() - d.t > 650) return; // 拖拽/长按不算点击
      this._updatePointer(e);
      const hit = this.pick();
      this.onSelect?.(hit ? hit.partId : null, hit);
    };
    this._onPointerMove = (e) => {
      // 节流：距上次拾取 > 40ms 才做射线检测（拖拽时不拾取）
      const now = performance.now();
      if (now - this._lastPick < 40) return;
      this._lastPick = now;
      const hit = this.enabled ? this.pick() : null;
      const id = hit ? hit.partId : null;
      if (id !== this._lastHovered) {
        this._lastHovered = id;
        this.onHover?.(id, hit, e);
      } else if (id) {
        this.onHover?.(id, hit, e, true); // 同一部件：只更新提示框位置
      }
    };
    this._onLeave = () => {
      if (this._lastHovered !== null) {
        this._lastHovered = null;
        this.onHover?.(null, null, null);
      }
    };
    el.addEventListener('pointerdown', this._onPointerDown);
    el.addEventListener('pointerup', this._onPointerUp);
    el.addEventListener('pointermove', this._onPointerMove);
    el.addEventListener('pointerleave', this._onLeave);
  }

  /** 选中后：持久高亮由 model 负责，这里只记录，供后续扩展 */
  setSelected(partId) {
    this.selectedId = partId || null;
  }

  _updatePointer(e) {
    const r = this._el.getBoundingClientRect();
    this.pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    this.pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  }

  /** 射线拾取：返回 { partId, point, object } 或 null */
  pick() {
    const { camera } = this.sm;
    this.raycaster.setFromCamera(this.pointer, camera);
    const hits = this.raycaster.intersectObject(this.model.root, true);
    for (const h of hits) {
      const obj = h.object;
      if (!obj.isMesh || !obj.visible) continue;
      if (obj.userData.pickIgnore) continue;
      const partId = this._resolvePart(obj, h.face);
      if (partId) return { partId, point: h.point, object: obj, distance: h.distance };
    }
    return null;
  }

  /** 网格 → 部件名：优先 face 顶点 aPart，其次网格自身 userData.part */
  _resolvePart(mesh, face) {
    const geo = mesh.geometry;
    const attr = geo?.getAttribute?.('aPart');
    if (attr && face) {
      const idx = attr.getX(face.a);
      const name = PartIdRegistry.nameOf(idx);
      if (name) return name;
    }
    const p = mesh.userData.part;
    if (p && p !== 'floor') return p;
    return null;
  }

  dispose() {
    const el = this._el;
    el.removeEventListener('pointerdown', this._onPointerDown);
    el.removeEventListener('pointerup', this._onPointerUp);
    el.removeEventListener('pointermove', this._onPointerMove);
    el.removeEventListener('pointerleave', this._onLeave);
  }
}