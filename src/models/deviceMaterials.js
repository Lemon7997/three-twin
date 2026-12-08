import { COLORS } from '../config/theme.js';

/**
 * 设备级材质（在 MaterialLibrary 之后注册，共享同一 shader 补丁）
 * 覆盖可剖切外壳、熔料、塑件等。
 */
export const DEVICE_MATERIALS = {
  // 料筒外壳（完整）与半开壳（剖切时替换）
  barrelShell: { color: 0x9aa6b2, metalness: 0.92, roughness: 0.3 },
  barrelCut: { color: 0xc8d2dc, metalness: 0.9, roughness: 0.3, side: 'double' },
  // 螺杆螺棱
  screwFlight: { color: 0xa9b6c3, metalness: 0.95, roughness: 0.22 },
  // 加热圈（发红）
  heater: { color: 0x9a4a2a, metalness: 0.45, roughness: 0.55, emissive: 0xff4a10, emissiveIntensity: 0.18 },
  // 粒料
  pellet: { color: 0xe8eef4, metalness: 0.0, roughness: 0.35, transparent: true, opacity: 0.9 },
  // 模腔（半透明可看穿）
  moldCavity: { color: COLORS.part, metalness: 0.0, roughness: 0.2, transparent: true, opacity: 0.25 },
  // 熔融塑料
  melt: { color: COLORS.melt, metalness: 0.0, roughness: 0.35, emissive: 0xff5a00, emissiveIntensity: 0.55 },
  // 料筒内的熔料料柱：半透明，剖切时可见内部螺杆
  meltSoft: { color: COLORS.melt, metalness: 0.0, roughness: 0.3, transparent: true, opacity: 0.42, emissive: 0xff5a00, emissiveIntensity: 0.45, depthWrite: false },
  // 塑件
  part: { color: COLORS.part, metalness: 0.1, roughness: 0.22, transparent: true, opacity: 0.92 },
  // 输送带
  conveyorBelt: { color: 0x23262b, metalness: 0.0, roughness: 0.95 },
  // 光栅 / 安全
  lightCurtain: { color: 0xff5040, metalness: 0.0, roughness: 0.4, transparent: true, opacity: 0.35, emissive: 0xff2010, emissiveIntensity: 0.8 },
  safetyGlass: { color: COLORS.glass, metalness: 0.0, roughness: 0.05, transparent: true, opacity: 0.22, side: 'double' },
};