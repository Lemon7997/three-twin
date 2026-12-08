import * as THREE from 'three';
import { MATERIALS } from '../config/theme.js';
import { DEVICE_MATERIALS } from './deviceMaterials.js';
import { mergeTexture, floorGridTexture } from './texture.js';

/**
 * 材质库：所有部件共享同一组材质实例（复用，减少状态切换）
 * 支持：
 *  - 按部件索引的高亮（选中脉冲 + 菲涅尔描边）/ 淡化（聚焦时其余部件）
 *  - 内部透视（全局半透明）
 *  - 料筒加热圈红热、熔料流动动画
 */
// 参与楔形剖切的物料筒壳材质（整壳 / 剖切壳）
const BARREL_CUT_SET = new Set(['barrelShell', 'barrelCut']);
// 剖切时整体让位的辅助件（加热圈、保温罩、料筒内熔料柱）
const BARREL_CURTAIN_SET = new Set(['heater', 'accentDeep', 'meltSoft']);

export class MaterialLibrary {
  constructor(renderer) {
    this.materials = {};
    this.time = { value: 0 };
    this.heatLevel = 0.5;
    this._build(renderer);
  }

  _build(renderer) {
    const defs = { ...MATERIALS, ...DEVICE_MATERIALS };
    for (const [name, def] of Object.entries(defs)) {
      const params = {
        color: def.color,
        metalness: def.metalness ?? 0.5,
        roughness: def.roughness ?? 0.5,
        transparent: !!def.transparent,
        opacity: def.opacity ?? 1,
        emissive: def.emissive ?? 0x000000,
        emissiveIntensity: def.emissiveIntensity ?? 0,
      };
      if (name === 'safetyGlass') {
        params.depthWrite = false;
        params.side = THREE.DoubleSide;
      }
      if (def.side === 'double') params.side = THREE.DoubleSide;
      if (name === 'floor') {
        params.map = floorGridTexture();
      }
      if (name === 'melt') params.map = mergeTexture();
      const mat = new THREE.MeshStandardMaterial(params);
      mat.name = name;
      mat.userData.base = {
        opacity: params.opacity,
        transparent: params.transparent,
        emissiveIntensity: params.emissiveIntensity,
        color: new THREE.Color(params.color),
      };
      if (name === 'floor') mat.userData.noPart = true;
      this._patch(mat, name, params);
      this.materials[name] = mat;
      if (mat.map && renderer) mat.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    }
  }

  /** 为材质注入 aPart / 高亮 / 淡化 / 内部透视 shader 片段 */
  _patch(mat, matName, params) {
    const uniforms = {
      uSelPart: { value: -1 },
      uTime: this.time,
      uHighlightColor: { value: new THREE.Color(0x4fe3ff) },
      uDim: { value: 0 },
      uXray: { value: 0 },
      // 料筒纵向剖面（0 关 / 1 开）：只保留靠近观察者一侧，露出内部螺杆
      uSlice: { value: 0 },
      // 1 = 料筒壳（参与楔形剖切），0 = 其它部件（剖切时整体隐形，露出内部螺杆）
      uInBarrel: { value: BARREL_CUT_SET.has(matName) ? 1 : 0 },
      // 1 = 剖切时整体隐形的辅助件（加热圈 / 保温罩 / 熔料柱）
      uCurtain: { value: BARREL_CURTAIN_SET.has(matName) ? 1 : 0 },
    };
    const opaque = !params.transparent;
    mat.userData.uniforms = uniforms;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           attribute float aPart;
           varying float vPart;
           varying vec3 vPosLocal;
           varying float vFrontFacing;
         `)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vPart = aPart;
           vPosLocal = position;
           // 本地坐标 = 世界坐标的 (x, z, -y)（料筒壳 Rz90·Ry90 姿态）。
           // 楔形区 = 本地 (y,z) 平面的 0°..100° 扇区：本地 z>0 ⇔ 世界 -Y（下方），
           // 本地 y>0 ⇔ 世界 +Z（前），⇒ 世界“前下方”开口，正好迎着剖切镜头（front-bottom 光位）。
           float ang = atan(position.z, position.y);
           vFrontFacing = step(0.0, ang) * step(ang, 2.49);
         `);

      let frag = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uSelPart;
           uniform float uTime;
           uniform vec3 uHighlightColor;
           uniform float uDim;
           uniform float uXray;
           uniform float uSlice;
           uniform float uInBarrel;
           uniform float uCurtain;
           varying float vPart;
           varying vec3 vPosLocal;
           varying float vFrontFacing;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float matched = step(abs(vPart - uSelPart), 0.5);
           diffuseColor.rgb = mix(diffuseColor.rgb, uHighlightColor, matched * 0.45);`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           float fres = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 2.0);
           float pulse = 0.5 + 0.5 * sin(uTime * 5.0);
           totalEmissiveRadiance += uHighlightColor * matched * (0.35 + 0.9 * pulse + 2.2 * fres);
           ${matName === 'melt' ? 'totalEmissiveRadiance += vec3(1.0, 0.30, 0.02) * (0.30 + 0.22 * sin(vPosLocal.x * 16.0 - uTime * 5.0));' : ''}`
        );

      // 压暗（聚焦其它部件）+ 内部透视（不透明材质临时半透）统一在输出阶段处理
      frag = frag.split('#include <output_fragment>').join('#include <opaque_fragment>');
      frag = frag.replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
         gl_FragColor = vec4(outgoingLight, 1.0); // 输出阶段补回色值（新版 three 在 opaque_fragment 之外不再赋值）
         gl_FragColor.rgb *= mix(1.0, 0.42, uDim * (1.0 - matched));
         ${opaque ? 'gl_FragColor.a = mix(1.0, 0.16 + 0.55 * fres, uXray);' : ''}
         // —— 剖切：料筒沿世界 X 轴切开，只保留“前下方”240° 弧，露出内部螺杆全长
         //    本地坐标: 本地 y = 世界 z，本地 z = -世界 y
         // 剖切壳 barrelCut：删掉局部 z<0 那半边；保留下半圆有真实几何做开盖翻盖，
         // 默认 +Z 前侧观察时是“下半个料筒 + 掀开的翻盖”，而不是一条细缝
         if (uSlice > 0.5 && uInBarrel > 0.5 && vPosLocal.z < 0.0) discard;
         if (uSlice > 0.5 && uInBarrel > 0.5 && vPosLocal.z < 0.006) {
           // 剖口边缘一圈亮边，像一个真实切口（而不是一个洞）
           gl_FragColor.rgb = vec3(0.62, 0.68, 0.74);
         }
         // 剖切：料筒周围的加热圈 / 保温罩 / 熔料柱整体让位，露出螺杆
         if (uSlice > 0.5 && uCurtain > 0.5) discard;`
      );
      shader.fragmentShader = frag;
      mat.userData.fragmentPatchedSource = frag;
    };
    if (opaque) {
      // 让 uXray>0 时按半透明混合（材质 transparent 由 setXray 切换）
      mat.userData.opaque = true;
    }
    // 所有材质已共享同一个 this.time 对象（见 uniforms.uTime），无需逐材质同步
    mat.customProgramCacheKey = () => `twin-part-${matName}`;
  }

  get(name) {
    return this.materials[name] || this.materials.steel;
  }

  all() {
    return Object.values(this.materials);
  }

  setSelectedPart(partIndex) {
    for (const m of this.all()) m.userData.uniforms.uSelPart.value = partIndex;
  }

  setDim(dim) {
    this.dimmed = !!dim;
    for (const m of this.all()) {
      if (m.userData.noPart) continue;
      m.userData.uniforms.uDim.value = dim ? 1 : 0;
    }
  }

  setTime(t) {
    this.time.value = t;
  }

  /** 加热圈随料筒温度红热 */
  setHeat(level) {
    const m = this.materials.heater;
    if (!m) return;
    this.heatLevel = level;
    // 控制红热强度，避免在 ACES 色调映射下过曝成纯白
    m.emissiveIntensity = 0.12 + level * 0.5;
    m.emissive.setRGB(0.85, 0.24 + level * 0.12, 0.04);
  }

  /** 料筒剖面钻孔：只对料筒 / 加热圈 / 熔料柱生效（整机结构不被剪掉） */
  setSlice(on) {
    this.sliceOn = !!on;
    // 所有材质同步 uSlice：料筒壳按楔形切分，加热圈 / 保温罩 / 熔料柱在剖切时隐形
    for (const m of this.all()) {
      if (m.userData.uniforms?.uSlice) m.userData.uniforms.uSlice.value = on ? 1 : 0;
    }
  }

  /** 内部透视：不透明材质转半透，透明材质更透 */
  setXray(on) {
    for (const m of this.all()) {
      const base = m.userData.base;
      if (m.userData.noPart) continue; // 地面不参与
      if (m.name === 'melt' || m.name === 'heater' || m.name === 'part' || m.name === 'lightCurtain') continue;
      m.userData.uniforms.uXray.value = on ? 1 : 0;
      if (m.userData.opaque) {
        m.transparent = on ? true : base.transparent;
        m.depthWrite = !on;
        m.needsUpdate = true;
      } else if (!on) {
        m.opacity = base.opacity;
      }
    }
  }
}