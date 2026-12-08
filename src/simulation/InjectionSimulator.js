import { PROCESS_STEPS } from '../config/process.js';
import { PARAM_DEFS, QUALITY, CYCLE_SECONDS } from '../config/params.js';
import { easeInOut, easeOutCubic, easeOutBack, smoothstep } from '../core/easing.js';

/**
 * ============================================================
 * InjectionSimulator —— 注塑成型工艺状态机（纯逻辑，不接触 Three.js）
 *
 *  输入：update(dtFrames)         —— 统一时钟驱动的真实时间增量（秒）
 *        setSpeed / pause / stepTo / setLoop
 *  输出：emit('state', snapshot)  —— 每帧生成“纯数据”快照（0..1 进度量 + 工艺参数）
 *        emit('step', {index,...}) —— 工序切换
 *        emit('cycle', record)     —— 单件完成
 *
 *  工序：clamp → inject → hold → cool → open → eject → pick（循环）
 *  节拍：CYCLE_SECONDS（默认 30 s / 件），各工序时长见 config/process.js
 * ============================================================
 */
export class InjectionSimulator {
  constructor(bus) {
    this.bus = bus;
    this.steps = PROCESS_STEPS;
    this.cycleSeconds = CYCLE_SECONDS;
    this.speed = 1;
    this.paused = false;
    this.loop = true;
    this.singleStep = false; // 单步模式：每按一次只推进一个工序
    this._stepGate = true; // 单步模式下的“闸门”

    this.stepIndex = 0;
    this.stepElapsed = 0;
    this.totalElapsed = 0;
    this.clockAccum = 0;
    this.frame = 0;

    // —— 统计
    this.cycleCount = 0;
    this.goodCount = 0;
    this.totalProduced = 0;
    this.quality = 0.975;
    this.lastCycleTime = null;
    this.cycleStartT = 0;

    // —— 连续量（带缓动的物理量）
    this.clampFraction = 0; // 0 开模 / 1 合模
    this.ejectFraction = 0;
    this.screwPosition = 0; // 0 后极限（储料完成）/ 1 前极限（注射到底）
    this.screwRotation = 0;
    this.nozzleAdvance = 0;
    this.robot = { x: 0, z: 0, y: 0, grip: 0 };
    this.doorOpen = 0;
    this.partStage = 'inMold';
    this.partProgress = 0;
    this.partVisible = false;
    this.partCompleted = false;

    // —— 参数（一阶惯性滤波，模拟仪表响应）
    this.params = {};
    for (const [k, d] of Object.entries(PARAM_DEFS)) {
      this.params[k] = d.base;
    }
    this.params.screwPosition = 0;
    this.params.clampForce = 0;
    this.params.tonnage = 0;

    this._noise = 0;
    this._pressurePhase = 0;
    this.bus.emit('step', this._stepInfo(0));
  }

  // ------------------------------------------------------------
  // 控制接口（UI 调用）
  // ------------------------------------------------------------
  setSpeed(s) {
    this.speed = s;
  }

  setPaused(p) {
    this.paused = p;
    if (!p) this._stepGate = true;
    this.bus.emit('control', { paused: this.paused, speed: this.speed, loop: this.loop, singleStep: this.singleStep });
  }

  setLoop(v) {
    this.loop = v;
    this.bus.emit('control', { paused: this.paused, speed: this.speed, loop: this.loop, singleStep: this.singleStep });
  }

  setSingleStep(v) {
    this.singleStep = v;
    this._stepGate = true;
    this.bus.emit('control', { paused: this.paused, speed: this.speed, loop: this.loop, singleStep: this.singleStep });
  }

  /** 单步：暂停状态下推进到下一个工序边界 */
  step() {
    this.singleStep = true;
    this.paused = false;
    this._stepGate = true; // 允许越过当前工序边界
    this.bus.emit('control', { paused: this.paused, speed: this.speed, loop: this.loop, singleStep: this.singleStep });
  }

  /** 跳转到指定工序（流程条点击） */
  jumpTo(index) {
    const i = ((index % this.steps.length) + this.steps.length) % this.steps.length;
    this._enterStep(i, { jump: true });
    this.bus.emit('control', { paused: this.paused, speed: this.speed, loop: this.loop, singleStep: this.singleStep });
  }

  reset() {
    this.clampFraction = 0;
    this.ejectFraction = 0;
    this.screwPosition = 0;
    this.partCompleted = false;
    this.jumpTo(0);
  }

  // ------------------------------------------------------------
  // 主循环 tick（由 app 传入 clock.getDelta() 的秒数）
  // ------------------------------------------------------------
  update(dt) {
    this.frame++;
    // 暂停：不推进节拍，但参数仪表仍保留（不计算噪声，节省开销）
    if (!this.paused) this._advance(dt);
    const snapshot = this._snapshot();
    this.bus.emit('state', snapshot);
    return snapshot;
  }

  _advance(dt) {
    const step = this.steps[this.stepIndex];
    const dur = step.duration;
    const dtSim = dt * this.speed;
    this.stepElapsed += dtSim;
    this.totalElapsed += dtSim;
    this.clockAccum += dtSim;

    let finished = false;
    if (this.stepElapsed >= dur) {
      if (this.singleStep) {
        // 单步模式：停在当前工序末态
        this.stepElapsed = dur;
        this.paused = true;
        this.bus.emit('control', { paused: true, speed: this.speed, loop: this.loop, singleStep: true });
        finished = true;
      } else {
        const overflow = this.stepElapsed - dur;
        this._nextStep(overflow);
      }
    }
    this._updateContinuous(dtSim);
    this._updateParams(dtSim, this.stepElapsed / Math.max(0.001, dur));
  }

  _nextStep(overflow = 0) {
    const next = this.stepIndex + 1;
    if (next >= this.steps.length) {
      // 一个节拍完成
      this._completeCycle();
      if (!this.loop) {
        this.paused = true;
        this.stepElapsed = this.steps[this.steps.length - 1].duration;
        this.bus.emit('control', { paused: true, speed: this.speed, loop: this.loop, singleStep: this.singleStep });
        return;
      }
      this._enterStep(0);
      this.stepElapsed = overflow;
    } else {
      this._enterStep(next);
      this.stepElapsed = overflow;
    }
    this._updateContinuous(0);
  }

  _enterStep(index, opts = {}) {
    this.stepIndex = index;
    if (!opts.jump) this.stepElapsed = 0;
    const step = this.steps[index];
    // 进入条件：设定每个状态的“目标量”
    switch (step.id) {
      case 'clamp':
        this.partStage = 'inMold';
        this.partVisible = false;
        break;
      case 'inject':
        this.nozzleTarget = 1;
        break;
      case 'hold':
        break;
      case 'cool':
        this.nozzleTarget = 0;
        break;
      case 'open':
        break;
      case 'eject':
        this.partStage = 'eject';
        this.partVisible = true;
        break;
      case 'pick':
        this.partStage = 'drop';
        break;
    }
    this.bus.emit('step', { ...this._stepInfo(index), jump: !!opts.jump });
  }

  _stepInfo(index) {
    const s = this.steps[index];
    return {
      index,
      id: s.id,
      name: s.name,
      en: s.en,
      duration: s.duration,
      note: s.note,
      params: s.params,
      targets: s.targets,
    };
  }

  _completeCycle() {
    this.cycleCount++;
    const t = this.totalElapsed - this.cycleStartT;
    this.lastCycleTime = t;
    this.cycleStartT = this.totalElapsed;
    this.totalProduced++;
    // 良品率围绕基准波动（受料筒温度波动影响）
    const drift = (this.params.barrelTemp1 - 228) / 40;
    this.quality = Math.min(0.999, QUALITY.baseYield + Math.sin(this.cycleCount * 0.7) * 0.012 - Math.abs(drift) * 0.03);
    let good = true;
    const rejectRate = 1 - this.quality;
    if (Math.random() < rejectRate) good = false;
    if (good) this.goodCount++;
    this.bus.emit('cycle', {
      index: this.cycleCount,
      cycleTime: t,
      quality: this.quality,
      good,
      totalProduced: this.totalProduced,
      goodCount: this.goodCount,
      oee: this.goodCount / this.totalProduced,
    });
  }

  /** 连续机构量：按工序进度计算（带缓动） */
  _updateContinuous(dt) {
    const step = this.steps[this.stepIndex];
    const p = Math.min(1, this.stepElapsed / step.duration);
    const id = step.id;
    // 每个工序的起始连续量（避免跳变）
    if (this._lastStepId !== id) {
      this._base = {
        clamp: this.clampFraction,
        screw: this.screwPosition,
        eject: this.ejectFraction,
      };
      this._lastStepId = id;
      this._baseClamp = this.clampFraction;
    }

    // —— 合模量：clamp 从 开模止点 → 锁模；open 从 1 → 0
    if (id === 'clamp') this.clampFraction = this._base.clamp + (1 - this._base.clamp) * easeInOut(p);
    else if (id === 'open') this.clampFraction = Math.max(0, this._baseClamp * (1 - easeInOut(p)));
    else if (id === 'eject' || id === 'pick') this.clampFraction = 0;
    else this.clampFraction = 1;

    // —— 注射螺杆：0 后极限 → 0.62 注射 → 0.82 保压补缩 → 冷却后期熔胶回退
    if (id === 'inject') this.screwPosition = easeOutCubic(p) * 0.62;
    else if (id === 'hold') this.screwPosition = 0.62 + 0.2 * smoothstep(0, 0.3, p);
    else if (id === 'cool') {
      const back = 1 - 0.82;
      this.screwPosition = 0.82 - back * smoothstep(0.3, 0.8, p); // 熔胶 = 螺杆后退
    } else this.screwPosition = 0;
    // 塑化旋转：冷却阶段持续（熔胶），注射/保压不转
    if (id === 'cool') this.screwRotation += dt * 0.45;
    if (this.screwRotation > 1) this.screwRotation -= 1;

    // —— 顶针：顶出 → 停在行程末端（顶针板保持前位，承托制品）→ 取件阶段回程
    //    注：start/settle 只表示“进入/结束时的目标量”，缓动在 _updateContinuous 内按进度计算，
    //    顺序正确才能让顶针板停在顶出位，而不是每帧被重置为 0。
    if (id === 'eject') this.ejectFraction = Math.min(1, easeOutBack(Math.min(1, p * 1.15)));
    else if (id === 'pick') this.ejectFraction = p < 0.06 ? 1 : Math.max(0, 1 - smoothstep(0.06, 0.3, p));
    else this.ejectFraction = 0;

    // —— 喷嘴前进（注射/保压贴合）
    this.nozzleAdvance += ((this.nozzleTarget || 0) - this.nozzleAdvance) * Math.min(1, dt * 10);

    // —— 安全门：冷却后期开始开，取件结束关
    const doorMap = { cool: smoothstep(0.7, 1, p), open: 1, eject: 1, pick: 1 - smoothstep(0.75, 1, p), clamp: 0 };
    this.doorOpen = doorMap[id] ?? 0;

    // —— 机械手
    if (id === 'pick') {
      this.robot.x = easeInOut(Math.min(1, p / 0.28)); // 横移到模腔
      this.robot.z = p < 0.28 ? 0 : smoothstep(0.28, 0.42, p) - smoothstep(0.78, 0.92, p); // 伸入/退出
      this.robot.y = p > 0.42 ? smoothstep(0.42, 0.5, p) - smoothstep(0.6, 0.66, p) : 0; // 下探抓取
      this.robot.grip = p > 0.55 ? 1 : 0;
      if (p > 0.62 && p < 0.94) this.partStage = 'robot';
      if (p >= 0.94) this.partStage = 'conveyor';
      this.partProgress = Math.max(0, (p - 0.94) / 0.06);
    } else {
      this.robot.x = 0;
      this.robot.z = 0;
      this.robot.y = 0;
      this.robot.grip = 0;
    }

    // —— 塑件阶段
    if (id === 'eject') {
      this.partStage = 'eject';
      this.partVisible = true;
      this.partProgress = easeOutCubic(p);
    } else if (id === 'pick') {
      this.partVisible = true;
      this.partProgress = p;
    } else if (id === 'clamp') {
      this.partVisible = p < 0.15 ? false : this.partVisible;
      this.partStage = 'inMold';
    }
  }

  /** 工艺参数：随工序 + 噪声变化，一阶滤波 */
  _updateParams(dt, p) {
    const id = this.steps[this.stepIndex].id;
    const P = this.params;
    this._noise += dt * 0.6;
    const nz = Math.sin(this._noise * 3.1) * 0.6 + Math.sin(this._noise * 7.3 + 1.3) * 0.4;
    const k = Math.min(1, dt * 3); // 仪表响应时间常数

    // 目标值模型
    const target = {
      barrelTemp1: 228 + nz * 1.2 - (id === 'inject' ? 3 : 0),
      barrelTemp2: 226 + nz * 1.0,
      barrelTemp3: 220 + nz * 0.8,
      injectionPressure: id === 'inject' ? 92 * Math.sin(Math.min(1, p * 1.2) * Math.PI * 0.5) + nz * 1.5 : id === 'hold' ? 54 : 0,
      holdPressure: id === 'hold' ? 54 + nz * 1.2 : 0,
      clampForce: this.clampFraction * 1600,
      clampingSpeed: id === 'clamp' ? 62 * Math.sin(p * Math.PI) : id === 'open' ? 48 * Math.sin(p * Math.PI) : 0,
      screwSpeed: id === 'cool' ? 120 : id === 'hold' ? 8 : 0,
      meltAxialForce: id === 'inject' ? 1 : 0,
      moldTemp: id === 'cool' ? 60 - 6 * p + nz * 0.4 : id === 'inject' ? 68 + nz * 0.5 : 62 + nz * 0.5,
      hydTemp: 42 + nz * 0.3,
      motorPower: 14 + (this.clampFraction < 0.5 ? 12 : 0) + (id === 'inject' ? 6 : 0),
      cycleCount: this.cycleCount,
      goodRate: this.quality * 100,
    };

    for (const [key, def] of Object.entries(PARAM_DEFS)) {
      if (def.source === 'sim') continue;
      if (key === 'cycleCount' || key === 'goodRate') continue;
      if (target[key] === undefined) {
        // 保持型参数（无动态模型）：围绕 base 做小幅波动
        const base = def.base;
        const wob = nz * (def.wobble ?? 0.02) * base;
        P[key] = base + wob;
        continue;
      }
      P[key] += (target[key] - P[key]) * k;
      // 噪声（仪表抖动）
      if (def.noise) P[key] += nz * def.noise * 0.25;
      // 限幅
      if (def.range) P[key] = Math.min(def.range[1], Math.max(def.range[0], P[key]));
    }
    P.screwPosition = this.screwPosition * 100; // 0~100% → 柱塞行程
  }

  /** 输出给场景与 UI 的纯数据快照 */
  _snapshot() {
    const step = this.steps[this.stepIndex];
    const p = Math.min(1, this.stepElapsed / step.duration);
    return {
      frame: this.frame,
      t: this.totalElapsed,
      stepIndex: this.stepIndex,
      stepId: step.id,
      stepName: step.name,
      stepEn: step.en,
      stepProgress: p,
      stepElapsed: this.stepElapsed,
      stepDuration: step.duration,
      cycleProgress: this.totalElapsed % this.cycleSeconds / this.cycleSeconds,
      cycleTimeRemain: Math.max(0, this.cycleSeconds - (this.totalElapsed % this.cycleSeconds)),
      paused: this.paused,
      speed: this.speed,
      loop: this.loop,
      singleStep: this.singleStep,
      // 机构量（0..1）
      clampFraction: this.clampFraction,
      ejectFraction: this.ejectFraction,
      screwPosition: this.screwPosition,
      screwRotation: this.screwRotation,
      nozzleAdvance: this.nozzleAdvance,
      robotX: this.robot.x,
      robotZ: this.robot.z,
      robotY: this.robot.y,
      robotGrip: this.robot.grip,
      doorOpen: this.doorOpen,
      partStage: this.partStage,
      partProgress: this.partProgress,
      partVisible: this.partVisible,
      heatLevel: Math.min(1, Math.max(0.15, (this.params.barrelTemp1 - 180) / 60)),
      // 工艺参数
      params: { ...this.params },
      // 统计
      cycleCount: this.cycleCount,
      totalProduced: this.totalProduced,
      goodCount: this.goodCount,
      quality: this.quality,
      lastCycleTime: this.lastCycleTime,
      cycleSeconds: this.cycleSeconds,
    };
  }
}