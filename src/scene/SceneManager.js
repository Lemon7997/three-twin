import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RENDER, CAMERA } from '../config/dimensions.js';
import { COLORS } from '../config/theme.js';

/**
 * 场景、渲染器、三点布光与环境（PMREM 程序化环境）
 */
export class SceneManager {
  constructor(container, quality = { shadowMapSize: RENDER.shadowMapSize, pixelRatioCap: RENDER.pixelRatioCap, antialias: true }) {
    this.quality = quality;
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1016);
    this.scene.fog = new THREE.Fog(0x0b1016, 22, 48);

    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, CAMERA.near, CAMERA.far);
    this.camera.position.set(...CAMERA.initial.pos);

    // 按需渲染模式下，外部重绘可能发生在两帧之间，此时合成器会取到已清空的缓冲（表现为画布闪烁）；
    // 保留绘制缓冲（preserveDrawingBuffer）可消除该问题，代价仅为少量显存
    this.renderer = new THREE.WebGLRenderer({
      antialias: quality.antialias,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.pixelRatioCap));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = RENDER.toneMappingExposure;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // 按需渲染模式：渲染循环外的外部重绘（截图/离屏合成/面板拖动重排）可能发生在两帧之间，
    // 此时合成器会取到已被清空的缓冲，导致 3D 画布在屏幕上一闪一闪；
    // 保留绘制缓冲可避免该问题（开销仅为显存，常见于按需渲染应用）
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...CAMERA.initial.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = CAMERA.minDistance;
    this.controls.maxDistance = CAMERA.maxDistance;
    this.controls.minPolarAngle = CAMERA.minPolar;
    this.controls.maxPolarAngle = CAMERA.maxPolar;
    this.controls.screenSpacePanning = true;
    this.controls.zoomSpeed = 0.8;
    this.controls.panSpeed = 0.7;
    this.controls.rotateSpeed = 0.6;
    this.controls.enablePan = true;
    // 平移范围限制：防止把视角拖到设备之外或穿地
    this.controls.addEventListener('change', () => {
      this._clampTarget();
      this.dirty = true; // 相机变化 → 需要重绘
    });
    this.dirty = true;
    this.controls.update();

    this._buildLights();
    this._buildEnvironment();

    this._onResize = this.resize.bind(this);
    window.addEventListener('resize', this._onResize);
    this.resize();

    // 上下文丢失恢复
    this.contextLost = false;
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
      console.warn('[SceneManager] WebGL context lost');
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      console.info('[SceneManager] WebGL context restored');
      this.handleContextRestored();
    });
  }

  _buildLights() {
    // 环境光（半球光：天蓝灰 + 地面暗）
    // 半球光弱一点：料筒内壁朝下，太强的“天光”会把它照成全白（内部看不清）
    const hemi = new THREE.HemisphereLight(0x9fc9e6, 0x11151a, 0.32);
    this.scene.add(hemi);

    // 主光：平行光（唯一投影光源）
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(6.5, 9, 5.5);
    key.castShadow = true;
    key.shadow.mapSize.set(this.quality.shadowMapSize, this.quality.shadowMapSize);
    key.shadow.camera.left = -7;
    key.shadow.camera.right = 7;
    key.shadow.camera.top = 7;
    key.shadow.camera.bottom = -7;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 30;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);
    this.keyLight = key;

    // 补光：冷色（右后方）
    const fill = new THREE.DirectionalLight(0x7fd8ff, 0.85);
    fill.position.set(-7, 4.5, -6);
    this.scene.add(fill);

    // 轮廓光：品牌青色（左后方）
    const rim = new THREE.DirectionalLight(0x00e5ff, 1.1);
    rim.position.set(-3, 3.2, 8);
    this.scene.add(rim);

    // 顶灯（柔和的顶部面光）
    const top = new THREE.DirectionalLight(0xdce8f2, 0.5);
    top.position.set(0, 12, 0);
    this.scene.add(top);
  }

  /** 高质量档切换阴影贴图分辨率（上下文恢复 / 自适应降档时调用） */
  setShadowQuality(size) {
    if (!this.keyLight || !size) return;
    this.quality.shadowMapSize = size;
    const map = this.keyLight.shadow.map;
    if (map) {
      map.dispose();
      this.keyLight.shadow.map = null;
    }
    this.keyLight.shadow.mapSize.set(size, size);
    this.dirty = true;
  }

  /** 程序化环境贴图（PMREM）：渐变天空 + 若干柔光面板，供 PBR 金属反射 */
  _buildEnvironment() {
    if (this._envRT) this._envRT.dispose();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    // 渐变背景球
    const skyGeo = new THREE.SphereGeometry(40, 32, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        top: { value: new THREE.Color(0x29485f) },
        mid: { value: new THREE.Color(0x121a22) },
        bottom: { value: new THREE.Color(0x05070a) },
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader:
        'uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = h > 0.0 ? mix(mid, top, pow(h,0.6)) : mix(mid, bottom, pow(-h,0.5)); gl_FragColor = vec4(c,1.0); }',
    });
    envScene.add(new THREE.Mesh(skyGeo, skyMat));
    // 柔光面板（模拟车间顶部灯带）
    const panelMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 1.0, 1.0) });
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(10, 2), panelMat);
      p.position.set(0, 14, -8 + i * 5.5);
      p.rotation.x = Math.PI / 2;
      envScene.add(p);
    }
    const sidePanel = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 0.78, 0.95) }));
    sidePanel.position.set(-14, 6, 0);
    sidePanel.lookAt(0, 4, 0);
    envScene.add(sidePanel);
    const warm = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.82, 0.6) }));
    warm.position.set(14, 5, 4);
    warm.lookAt(0, 3, 0);
    envScene.add(warm);

    const envRT = pmrem.fromScene(envScene, 0.04);
    this._envRT = envRT;
    this.scene.environment = envRT.texture;
    this.scene.environmentIntensity = 0.85;
    pmrem.dispose();
    skyGeo.dispose();
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.quality.pixelRatioCap));
    this.renderer.setSize(w, h, false);
    this.dirty = true; // 尺寸变化 → 下一帧必须重绘（按需渲染）
  }

  /** 限制 controls.target 的范围（设备中心 ± panLimit、高度限制） */
  _clampTarget() {
    const t = this.controls.target;
    const L = CAMERA.panLimit;
    const x = Math.min(L, Math.max(-L, t.x));
    const z = Math.min(L, Math.max(-L, t.z));
    const y = Math.min(3.2, Math.max(0.05, t.y));
    if (x !== t.x || y !== t.y || z !== t.z) t.set(x, y, z);
  }

  /** 绘制一帧（由 main 的脏检查决定是否调用）；控制器阻尼期间也会置脏 */
  render() {
    if (this.contextLost) return;
    this.renderer.render(this.scene, this.camera);
    this.dirty = false;
  }

  /** 每帧调用：推进控制器阻尼；阻尼未收敛时保持脏状态 */
  updateControls() {
    const active = this.controls.update();
    if (active) this.dirty = true;
    return active;
  }

  /**
   * 上下文丢失恢复：仿真继续跑（纯逻辑），这里补回环境贴图与阴影贴图的 GPU 资源；
   * three 会自动重新上传几何/纹理，本方法主要重建 PMREM 环境与阴影。
   */
  handleContextRestored() {
    this.contextLost = false;
    this._buildEnvironment();
    this.scene.traverse((o) => {
      if (o.isMesh && o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((m) => (m.needsUpdate = true));
      }
    });
    if (this.keyLight) this.keyLight.shadow.needsUpdate = true;
    this.resize();
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}