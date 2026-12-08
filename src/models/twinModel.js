import * as THREE from 'three';
import { MaterialLibrary } from './materials.js';
import { PartIdRegistry } from './builder.js';
import { createBaseFrame } from './baseFrame.js';
import { createClampUnit, applyClampState } from './clampUnit.js';
import { createInjectionUnit } from './injectionUnit.js';
import { createAux } from './auxiliary.js';
import { createSafety } from './safety.js';
import { createPart } from './part.js';
import { EXPLODE_VECTORS, EXPLODE_FACTOR } from '../config/explode.js';

/**
 * ============================================================
 * TwinModel：设备总装 + “状态 → 场景”映射（唯一的写场景入口）
 *  1) 调用各部件建模函数拼装层级 Group（每个部件独立 Group，userData.partId）
 *  2) applyState(snapshot)：把仿真快照中的纯数据（0..1 进度量）映射为变换
 *  3) 选择高亮 / 淡化 / 剖切 / 透视 / 爆炸
 * 注意：applyState 只做“数据→变换”的机械映射，不含工艺逻辑（工艺在 simulation 模块）
 * ============================================================ */
export class TwinModel {
  constructor(DIM, renderer) {
    this.DIM = DIM;
    this.lib = new MaterialLibrary(renderer);
    this.root = new THREE.Group();
    this.root.name = 'injectionMachine';
    this._build();
  }

  _build() {
    const { lib } = this;
    const DIM = this.DIM;

    this.base = createBaseFrame(lib, DIM);
    this.root.add(this.base.group);

    this.clamp = createClampUnit(lib, DIM);
    this.root.add(this.clamp.clampRoot);

    this.inject = createInjectionUnit(lib, DIM);
    this.root.add(this.inject.barrelRoot);

    this.aux = createAux(lib, DIM);
    this.aux.auxGroups.forEach((g) => this.root.add(g));

    this.safety = createSafety(lib, DIM);
    this.root.add(this.safety.group);

    this.part = createPart(lib, DIM);
    this.root.add(this.part);

    // 可爆炸的顶层部件（按 partId 注册方向）
    this._explodeGroups = [];
    const skip = new Set(['injectionUnit', 'clampUnit']);
    this.root.children.forEach((o) => {
      const pid = o.userData.partId;
      if (pid && EXPLODE_VECTORS[pid] && !skip.has(pid)) {
        this._explodeGroups.push({ obj: o, base: o.position.clone(), vec: new THREE.Vector3(...EXPLODE_VECTORS[pid]) });
      }
    });
    this._explodeGroups.push({ obj: this.inject.barrelRoot, base: this.inject.barrelRoot.position.clone(), vec: new THREE.Vector3(...EXPLODE_VECTORS.injectionUnit) });
    this._explodeGroups.push({ obj: this.clamp.clampRoot, base: this.clamp.clampRoot.position.clone(), vec: new THREE.Vector3(...EXPLODE_VECTORS.clampUnit) });

    // 拾取索引：mesh → partId（网格自身的 part 名），partId → Group
    this.partIndex = PartIdRegistry;
    this.partGroups = new Map();
    this.root.traverse((o) => {
      if (o.isGroup && o.userData.partId && !this.partGroups.has(o.userData.partId)) this.partGroups.set(o.userData.partId, o);
    });
  }

  // ============================================
  // 仿真快照 → 场景变换
  // ============================================
  applyState(s) {
    const I = this.DIM.injection;

    // ① 合模 / 曲肘 / 顶针板
    const res = applyClampState(this.clamp, s.clampFraction ?? 0, s.ejectFraction ?? 0);
    this._moldX = res.moldX;

    // ② 螺杆：轴向位置（0 后极限 → 0.32 m 前极限）+ 塑化旋转
    this.inject.screw.position.x = I.barrelX + (s.screwPosition ?? 0) * 0.32;
    this.inject.screw.userData.spin.rotation.x = -(s.screwRotation ?? 0) * Math.PI * 4;

    // ③ 料筒内熔料长度（随注射消耗）
    //    熔料柱：贴住螺杆头，注射时随螺杆前移并缩短（熔料被注出），塑化时回退变长
    const melt = this.inject.meltInBarrel;
    const mt = s.screwPosition ?? 0;
    melt.scale.x = Math.max(0.18, 1 - mt * 0.72);
    melt.position.x = (melt.userData.baseX ?? melt.position.x) + mt * 0.32 * 0.55;

    // ④ 加热圈红热
    this.lib.setHeat(s.heatLevel ?? 0.5);

    // ⑤ 喷嘴前移贴靠浇口
    if (this.inject.nozzleGroup) this.inject.nozzleGroup.position.x = (s.nozzleAdvance ?? 0) * 0.2;

    // ⑥ 塑化驱动与同步带：螺杆转动时联动（视觉跟随）
    if (this.inject.driveGroup) this.inject.driveGroup.rotation.x = 0;

    // ⑦ 机械手（横移 X / 升降 Y / 手臂伸出 Z / 松开）
    const refs = this.aux.robot.userData.refs;
    const [bx, by, bz] = refs.base;
    refs.carriage.position.x = bx + (s.robotX ?? 0) * 1.5;
    refs.carriage.position.y = by - (s.robotY ?? 0) * 0.42;
    refs.arm.scale.z = Math.max(0.12, (s.robotZ ?? 0));
    const gs = 1 - (s.robotGrip ?? 0) * 0.12;
    refs.gripper.scale.set(gs, 1, gs);

    // ⑧ 安全门 + 光栅
    if (this.safety.door) this.safety.door.rotation.x = -(s.doorOpen ?? 0) * 1.35;
    const curtain = this.lib.materials.lightCurtain;
    if (curtain) {
      const opening = (s.doorOpen ?? 0) > 0.15;
      curtain.color.setHex(opening ? 0xff3020 : 0x35d07f);
      curtain.emissive.setHex(opening ? 0xff2010 : 0x22a85a);
      curtain.emissiveIntensity = opening ? 2.2 : 0.6;
      curtain.opacity = opening ? 0.6 : 0.22;
    }

    // ⑨ 塑件
    this._applyPartState(s);
  }

  _applyPartState(s) {
    const p = this.part;
    const plateY = this.clamp.plateY;
    const moldX = this._moldX ?? this.clamp.moldX;
    const platenFront = this.clamp.movingPlaten.position.x + this.clamp.plateT / 2 + 0.18; // 公模芯前端
    p.visible = !!s.partVisible;
    if (!p.visible) return;
    p.rotation.set(0, 0, Math.PI / 2);
    p.scale.setScalar(1);
    switch (s.partStage) {
      case 'inMold':
        p.position.set(moldX, plateY, 0);
        break;
      case 'eject':
        p.position.set(moldX + (s.partProgress ?? 0) * 0.22, plateY, 0);
        break;
      case 'drop': {
        const k = s.partProgress ?? 0;
        p.position.set(platenFront + 0.1 + k * 0.2, plateY - k * k * (plateY - 0.78), k * 0.35);
        p.rotation.set(0, 0, Math.PI / 2 + k * 0.6);
        break;
      }
      case 'robot': {
        const g = this.aux.robot.userData.refs.gripper;
        g.getWorldPosition(p.position);
        p.position.y -= 0.16;
        p.rotation.set(0, 0, 0);
        break;
      }
      case 'conveyor': {
        const k = s.partProgress ?? 0;
        p.position.set(1.6 - k * 2.2, 0.86, this.DIM.robot.base[1] - 0.42);
        p.rotation.set(0, 0, 0);
        break;
      }
      default:
        p.visible = false;
    }
  }

  // ============================================
  // 显示模式
  // ============================================
  setSelectedPart(partId) {
    const idx = partId ? this.partIndex.get(partId) : -1;
    this.lib.setSelectedPart(idx);
    this.lib.setDim(partId ? 1 : 0);
  }

  setExplode(ratio) {
    for (const e of this._explodeGroups) {
      e.obj.position.copy(e.base).addScaledVector(e.vec, ratio * EXPLODE_FACTOR);
    }
  }

  /**
   * 剖切时建议的观察位（纯计算，不改场景）。料筒剖口是“前 / 上 / 观察者”三条棱夹出的楔形，
   * 但 -X/+Z 方向被喷嘴座、液压站线缆挡住，正前方又被定模板遮住 —— 实测 +Z 侧 30° 补光位
   * 能把整根剖开的料筒看全，因此从这里沿轴向看过去。
   */
  revealInternals() {
    const I = this.DIM.injection;
    // 料筒剖口朝上方：镜头放在“上前方”（+Y/+Z）略偏 +X，能看到螺杆全长，
    // 又不与默认观察锥（+X/+Y/+Z）冲突 —— 切剖切开关时镜头只做小幅过渡
    const center = new THREE.Vector3(I.barrelX + 0.08, I.barrelY - 0.06, 0);
    const dir = new THREE.Vector3(0.12, 0.62, 0.78).normalize();
    const dist = I.barrelL * 1.6;
    const pos = center.clone().addScaledVector(dir, dist);
    pos.y = Math.max(pos.y, 0.45);
    return { position: pos, target: center };
  }

  /** 剖切：料筒整壳换剖切壳（楔形剖口），加热圈 / 熔料柱同步按轴切面裁剪 */
  setCutaway(on) {
    const { fullShell, halfShell, cover, cutRims } = this.inject.barrelShell;
    fullShell.visible = !on;
    halfShell.visible = on;
    if (cover) cover.visible = !on; // 保温罩在剖切时让位，不挡缺口
    if (cutRims) cutRims.visible = on;
    // 剖切：料筒沿整根长度纵向剖开（半开壳 + 加热圈/熔料柱按轴向平面裁剪），
    // 露出内部梯度螺杆、螺纹与熔料；模具型腔在开模后也可看到（合模时切换为半透熔体）
    this.lib.setSlice(on);
  }

  /** 内部透视 */
  setXray(on) {
    this.lib.setXray(on);
  }

  /** 材质动画时间（熔料流动 / 高亮脉冲 / 传送带） */
  setTime(t) {
    this.lib.setTime(t);
  }

  /** 选中标注环：金色光环跟随部件（标签 sprite 由 UI 层 Camera-facing 叠加，环由场景显示） */
  setMarker(obj) {
    if (!this._marker) {
      const g = new THREE.RingGeometry(0.04, 0.06, 40);
      const m = new THREE.MeshBasicMaterial({ color: 0x4fe3ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
      this._marker = new THREE.Mesh(g, m);
      this._marker.userData.pickIgnore = true;
      this._marker.renderOrder = 5;
      this.root.add(this._marker);
    }
    this._marker.visible = !!obj;
    this._markerObj = obj;
  }

  /** 更新标注环位置/朝向（面向相机）+ 呼吸缩放 */
  updateMarker(camera, t) {
    const m = this._marker;
    if (!m || !m.visible || !this._markerObj) return;
    const box = new THREE.Box3().setFromObject(this._markerObj);
    if (box.isEmpty()) {
      m.visible = false;
      return;
    }
    box.getCenter(m.position);
    const s = box.getSize(new THREE.Vector3()).length() * 0.5;
    m.position.y += s * 0.55;
    m.quaternion.copy(camera.quaternion);
    const k = (0.55 + s * 0.5) * (1 + Math.sin(t * 4) * 0.08);
    m.scale.setScalar(k);
  }

  partGroupOf(partId) {
    return this.partGroups.get(partId) || null;
  }

  dispose() {
    this.root.traverse((o) => {
      if (o.isMesh) o.geometry.dispose();
    });
    for (const m of this.lib.all()) m.dispose();
  }
}