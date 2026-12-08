import * as THREE from 'three';
import { SceneManager } from './scene/SceneManager.js';
import { TwinModel } from './models/twinModel.js';
import { EventBus } from './core/eventBus.js';
import { InjectionSimulator } from './simulation/InjectionSimulator.js';
import { Picker } from './interaction/Picker.js';
import { CameraFocus } from './interaction/CameraFocus.js';
import { DIM, CAMERA_PRESETS } from './config/dimensions.js';
import { MACHINE_INFO } from './config/process.js';
import { resolveQuality } from './config/quality.js';
import { collectUI } from './ui/selectors.js';
import { ParamCards } from './ui/ParamCards.js';
import { StepFlow } from './ui/StepFlow.js';
import { ControlPanel } from './ui/ControlPanel.js';
import { renderLegend } from './ui/Legend.js';
import { HoverTip } from './ui/HoverTip.js';
import { HUD } from './ui/HUD.js';

/**
 * ============================================================
 * 入口：装配 scene / models / simulation / interaction / ui 五大模块
 *
 *   数据流（单向为主）：
 *     InjectionSimulator --bus('state')--> 渲染循环取快照 --> TwinModel.applyState + HUD.update
 *     UI 控件 --handlers--> TwinApp --方法调用--> simulator 控制接口 / model 显示模式
 *     Picker --onSelect/onHover--> TwinApp --> HUD / HoverTip / CameraFocus
 *
 *   渲染：requestAnimationFrame + 脏检查
 *     - 仿真运行中、相机在动、有选中脉冲、镜头 Tween 在动 → 重绘
 *     - 全部静止时跳过 renderer.render，降低 GPU/CPU 占用
 * ============================================================ */
class TwinApp {
  constructor() {
    const quality = resolveQuality();
    this.quality = quality;
    this.container = document.getElementById('viewport');

    // —— 场景：渲染器 / 相机 / 控制器 / 灯光 / 地面
    this.sm = new SceneManager(this.container, quality);

    // —— 模型：程序化生成整台设备（约数百个独立 Group）
    const t0 = performance.now();
    this.model = new TwinModel(DIM, this.sm.renderer);
    this.sm.scene.add(this.model.root);
    this.buildMs = performance.now() - t0;

    // —— 仿真：纯逻辑状态机，只通过 EventBus 发数据
    this.bus = new EventBus();
    this.sim = new InjectionSimulator(this.bus);

    // —— 交互：镜头聚焦 Tween + Raycaster 拾取
    this.focus = new CameraFocus(this.sm, this.model);
    this.picker = new Picker(this.sm, this.model, {
      onSelect: (id, hit) => this.select(id, hit),
      onHover: (id, hit, evt) => this.hover(id, hit, evt),
    });

    // —— UI：DOM 绑定（面板元素写在 index.html，样式在 ui/styles.css）
    this.ui = collectUI();
    if (this.ui.machineName) this.ui.machineName.textContent = MACHINE_INFO.name;
    this.paramCards = new ParamCards(this.ui.paramGrid);
    this.stepFlow = new StepFlow(this.ui.stepFlow, { onJump: (i) => this.jumpTo(i) });
    renderLegend(this.ui.legendList);
    this.hoverTip = new HoverTip(this.ui.tooltip);
    this.control = new ControlPanel(this.ui, {
      onSpeed: (s) => this.sim.setSpeed(s),
      onPause: () => this.togglePause(),
      onStep: () => this.singleStep(),
      onLoop: () => this.toggleLoop(),
      onResetView: () => this.resetView(),
      onOverview: () => this.overview(),
      onXray: (on) => this.setXray(on),
      onCutaway: (on) => this.setCutaway(on),
      onExplode: (r) => this.setExplode(r),
    });
    this.hud = new HUD(this.ui, {
      paramCards: this.paramCards,
      stepFlow: this.stepFlow,
      control: this.control,
      onCloseSelect: () => this.select(null),
      onFocusSelect: (id) => this.focusPart(id),
    });

    // —— 事件订阅：只在状态变化时记录快照（脏检查）
    this.bus.on('state', (snap) => {
      this.snapshot = snap;
    });
    this.bus.on('control', (c) => this.control.syncControl(c));
    this.bus.on('cycle', (rec) => this.onCycle(rec));

    // —— 渲染循环状态
    this.clock = new THREE.Clock();
    this.snapshot = null;
    this.selectedId = null;
    this._fpsAcc = 0;
    this._fpsFrames = 0;
    this._fpsLast = performance.now();
    this._degraded = false;
    // 快照留出读取口（调试 / 自动化校验用）
    this.sim.getSnapshot = () => this.snapshot;
    this._tick = this.tick.bind(this);

    // 首帧预编译着色器：避免渲染开始时卡顿
    try {
      this.sm.renderer.compile(this.sm.scene, this.sm.camera);
    } catch (e) {
      /* 部分 WebGL1 环境不支持 compile，忽略 */
    }

    this._hideLoading();
    requestAnimationFrame(this._tick);
  }

  _hideLoading() {
    const el = document.getElementById('loading');
    if (!el) return;
    const sub = document.getElementById('loading-sub');
    if (sub) sub.textContent = `建模完成 · ${this.buildMs.toFixed(0)} ms · 画质 ${this.quality.level}`;
    setTimeout(() => el.classList.add('hide'), 150);
    setTimeout(() => el.remove(), 1000);
  }

  // ------------------------------------------------------------
  // 选中 / 悬停
  // ------------------------------------------------------------
  select(partId, hit) {
    const id = partId || null;
    if (id === this.selectedId) return;
    this.selectedId = id;
    this.model.setSelectedPart(id);
    this.model.setMarker(id ? this.model.partGroupOf(id) : null);
    this.picker.setSelected(id); // 选中部件降低悬停灵敏度
    if (hit?.object) this._lastHit = hit.object;
  }

  hover(partId, hit, evt) {
    this.hoverTip.set(partId, evt);
    if (this.container) this.container.style.cursor = partId ? 'pointer' : '';
  }

  focusPart(partId) {
    const id = partId || this.selectedId;
    if (!id) return;
    this.focus.focusPart(id);
    this.sm.dirty = true; // 按需渲染：相机 Tween 期间由 tick 持续置脏，这里保证首帧
  }

  // ------------------------------------------------------------
  // 控制
  // ------------------------------------------------------------
  togglePause() {
    const paused = !this.sim.paused;
    this.sim.setPaused(paused);
    if (paused) this.sim.setSingleStep(false);
    this.control.syncControl({
      paused,
      speed: this.sim.speed,
      loop: this.sim.loop,
      singleStep: this.sim.singleStep,
    });
  }

  singleStep() {
    this.sim.step();
    this.control.syncControl({
      paused: this.sim.paused,
      speed: this.sim.speed,
      loop: this.sim.loop,
      singleStep: true,
    });
    this.toast('单步：推进到下一工序结束');
  }

  toggleLoop() {
    this.sim.setLoop(!this.sim.loop);
    this.toast(this.sim.loop ? '循环开：工序无限循环' : '循环关：跑完一个节拍自动暂停');
  }

  jumpTo(index) {
    this.sim.jumpTo(index);
    this.sm.dirty = true;
    this.stepFlow?.resetProgressMarks?.();
  }

  resetView() {
    this.focus.reset();
    this.select(null);
  }

  overview() {
    this.focus.flyTo(CAMERA_PRESETS.overview.pos, CAMERA_PRESETS.overview.target);
    this.select(null);
  }

  // ------------------------------------------------------------
  // 显示模式：透视 / 剖切 / 爆炸
  // ------------------------------------------------------------
  setXray(on) {
    this.model.setXray(on);
    this.sm.dirty = true;
    this.toast(on ? '内部透视已开启：外壳半透明' : '内部透视已关闭');
  }

  /**
   * 剖切开关：打开时同步把镜头带到能看见料筒楔形剖口的俯视机位
   * （默认观察锥 +X+Y+Z 看不见料筒前侧剖面，所以这里自动转向）
   */
  setCutaway(on) {
    // 打开剖切时暂时关闭 X-Ray（料筒换剖切壳才能看清楔形剖口），关剖切后恢复原选择
    const xrayBox = this.ui?.toggleXray || document.getElementById('toggle-xray');
    if (on) {
      this._xrayBeforeCut = xrayBox?.checked ?? this._xrayBeforeCut;
      this.model.setXray(false);
    } else if (this._xrayBeforeCut) {
      this.model.setXray(true);
    }
    this.model.setCutaway(on);
    if (on) {
      const v = this.model.revealInternals();
      this.focus.flyTo(v.position, v.target, 1.0, true);
      this.toast('剖切已开启：料筒前侧楔形剖口 → 内部螺杆 / 熔料 / 模具型腔');
    } else {
      this.toast('剖切已关闭');
    }
    this.sm.dirty = true;
  }

  setExplode(ratio) {
    this.model.setExplode(ratio);
    this.sm.dirty = true; // 按需渲染：显式请求重绘
  }

  onCycle(rec) {
    this.toast(`产出一件：${rec.good ? '良品 ✓' : '不良品 ✗'} · 良品率 ${(rec.oee * 100).toFixed(1)}%`);
  }

  toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
  }

  // ------------------------------------------------------------
  // 渲染循环
  // ------------------------------------------------------------
  tick() {
    requestAnimationFrame(this._tick);
    if (this.sm.contextLost) return;

    const dt = Math.min(this.clock.getDelta(), 0.1);

    // 1) 仿真推进 → 快照（暂停时不推进节拍）
    const snap = this.sim.update(dt);

    // 2) 快照 → 场景（内部做数值比对，只在变化时写 position/rotation）
    this.model.applyState(snap);
    this.model.setTime(snap.t);

    // 3) 快照 → UI（内部脏检查）
    this.hud.update(snap, { selectedId: this.selectedId });

    // 4) 镜头 Tween
    const camBusy = !!this.focus.tween;
    if (camBusy) this.focus.update(dt);

    // 5) 选中标注环始终朝向相机
    this.model.updateMarker(this.sm.camera, snap.t);

    // 6) 控制器阻尼（返回是否仍在运动）
    const ctrlMoving = this.sm.updateControls();
    if (ctrlMoving) this.sm.dirty = true;

    // 7) 按需渲染：仿真暂停且无交互、相机静止时跳过绘制
    const animating = !snap.paused || !!this.selectedId || camBusy || this.focus.dragging;
    if (animating || this.sm.dirty) {
      this.sm.render();
    }

    // 8) FPS 统计（真实墙钟，每 1 s 刷新）+ 自适应降档
    const now = performance.now();
    this._fpsAcc += (now - this._fpsLast) / 1000;
    this._fpsLast = now;
    this._fpsFrames++;
    if (this._fpsAcc >= 1) {
      const fps = this._fpsFrames / this._fpsAcc;
      this.hud.setFps(fps, this.quality.level);
      this._fpsAcc = 0;
      this._fpsFrames = 0;
      this._autoQuality(fps);
    }
  }

  /** 自适应降档：连续 3 次抽样低于 34 FPS 且非软件光栅时降到 medium（只降一次） */
  _autoQuality(fps) {
    if (this._degraded || this.quality.level === 'medium' || this.quality.level === 'low') return;
    if (fps < 34) this._lowFpsCount = (this._lowFpsCount || 0) + 1;
    else this._lowFpsCount = 0;
    if (this._lowFpsCount >= 3) {
      this._degraded = true;
      this.quality = { ...this.quality, level: 'medium', pixelRatioCap: 1.5, shadowMapSize: 1024 };
      this.sm.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.sm.setShadowQuality(1024);
      this.sm.resize();
      this.toast('帧率偏低，已自动降档为 medium');
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  try {
    window.__twin = new TwinApp();
  } catch (err) {
    console.error('[twin] 初始化失败', err);
    const loading = document.getElementById('loading');
    if (loading) {
      loading.innerHTML = `<p>初始化失败：${err.message}</p><pre style="white-space:pre-wrap;font-size:11px;text-align:left;max-width:900px;margin:10px auto;color:#8aa">${(err.stack || '')
        .split('\n')
        .slice(0, 6)
        .join('\n')}</pre><small>详见控制台</small>`;
    }
  }
});