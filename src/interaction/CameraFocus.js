import * as THREE from 'three';
import { CAMERA as CAM } from '../config/dimensions.js';
import { FOCUS_DIRECTION } from '../config/process.js';
import { easeInOut } from '../core/easing.js';

/**
 * 镜头聚焦（Tween）
 *  - 选中部件：按包围盒计算“恰好装下”的相机位（带方向偏移 FOCUS_DIRECTION）
 *  - 聚焦时其它部件轻微淡化（由 TwinModel/lib.setDim 负责）
 *  - 用户拖动 OrbController 立即中断 tween
 *  - reset()：回到初始总览视角
 */
const _box = new THREE.Box3();
const _center = new THREE.Vector3();
const _size = new THREE.Vector3();
const _tmp = new THREE.Vector3();

export class CameraFocus {
  constructor(sceneManager, model) {
    this.sm = sceneManager;
    this.model = model;
    this.tween = null;
    this.focusedPart = null;
    this.homePos = new THREE.Vector3(...CAM.initial.pos);
    this.homeTarget = new THREE.Vector3(...CAM.initial.target);
    this.controls.addEventListener('start', () => this.cancel());
  }

  get controls() {
    return this.sm.controls;
  }

  /** 部件包围盒（按 Group；若 partId 映射不到 Group 则退化为场景根） */
  partBox(partId) {
    const g = this.model.partGroupOf(partId);
    if (!g) return null;
    _box.setFromObject(g);
    return _box.isEmpty() ? null : _box;
  }

  focusPart(partId, { duration = 0.9, fill = 0.32 } = {}) {
    const box = this.partBox(partId);
    if (!box) return false;
    box.getCenter(_center);
    box.getSize(_size);
    const radius = Math.max(_size.length() * 0.5, 0.3);
    const cam = this.sm.camera;
    const vFov = THREE.MathUtils.degToRad(cam.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * cam.aspect);
    // 大部件（动模板组这类 ~2.6 m 结构）按包围球算距离，留足余量，避免镜头钻进去
    const fit = radius / Math.sin(Math.min(vFov, hFov) / 2);
    const dist = fit * (0.78 + 0.22 * THREE.MathUtils.clamp(radius / 1.2, 0.3, 1.0)) * (fill / 0.32);
    // 保持当前观察方位（只拉近不绕转），避免聚焦时相机绕到部件背面、被机身挡住
    const camPos = this.sm.camera.position;
    const dir = _tmp.copy(camPos).sub(_center);
    if (dir.lengthSq() < 1e-6) dir.set(...FOCUS_DIRECTION);
    dir.normalize();
    if (dir.y < 0.18) {
      dir.y = 0.18; // 略高一点的方位，保证俯视可见顶面与内部
      dir.normalize();
    }
    const pos = _center.clone().addScaledVector(dir, Math.max(dist, 0.9));
    pos.y = Math.max(pos.y, 0.35); // 不钻地
    this._start(pos, _center.clone(), duration);
    this.focusedPart = partId;
    return true;
  }

  reset(duration = 1.0) {
    this.focusedPart = null;
    this._start(this.homePos.clone(), this.homeTarget.clone(), duration);
  }

  /** 直接跳到某个视角（预设机位按钮） */
  flyTo(pos, target, duration = 0.9, guard = false) {
    this.focusedPart = null;
    this._start(new THREE.Vector3(...pos), new THREE.Vector3(...target), duration);
    // guard：机位是程序自动切换的，动画期间锁住轨道控制，避免残留的拖拽/滚轮惯性把镜头拉走
    this._guard = !!guard;
    if (this.controls && guard) {
      this._prevCtl = { enabled: this.controls.enabled };
      this.controls.enabled = false;
    }
  }

  _start(toPos, toTarget, duration) {
    this.cancel();
    // 限制目标距离在控制范围内
    this.tween = {
      t: 0,
      duration,
      fromPos: this.sm.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      toPos,
      toTarget,
      arc: this.sm.camera.position.distanceTo(toPos) * 0.08, // 弧线上扬，避免穿模
    };
  }

  cancel() {
    if (!this.tween) return;
    this.tween = null;
  }

  update(dt) {
    const tw = this.tween;
    if (!tw) return;
    tw.t = Math.min(1, tw.t + dt / tw.duration);
    const e = easeInOut(tw.t);
    this.sm.camera.position.lerpVectors(tw.fromPos, tw.toPos, e);
    this.sm.camera.position.y += Math.sin(Math.PI * e) * tw.arc;
    this.controls.target.lerpVectors(tw.fromTarget, tw.toTarget, e);
    _tmp.copy(this.controls.target);
    this.sm.camera.lookAt(_tmp);
    if (tw.t >= 1) {
      this.tween = null;
      if (this._guard && this.controls) {
        this.controls.enabled = this._prevCtl?.enabled ?? true;
        this.controls.update?.();
        this._guard = false;
      }
    }
  }
}