/**
 * 全局配色 & 材质参数（改这里即可换整体配色）
 * 所有颜色为 sRGB 十六进制；PBR 参数为金属度/粗糙度。
 */
export const COLORS = {
  // —— 机身喷涂（冷灰）
  bodyPaint: 0xd3d9e1,
  bodyPaintDark: 0xaeb7c2,
  bodyPaintDeep: 0x7f8a98,
  baseDark: 0x2b3138,
  // —— 品牌强调色（青蓝）
  accent: 0x00b8d4,
  accentDeep: 0x007c93,
  accentGlow: 0x4fe3ff,
  // —— 金属
  steel: 0xb9c2cc,
  steelDark: 0x6f7b88,
  chrome: 0xe6edf3,
  brass: 0xc9a25a,
  copper: 0xb87333,
  screwSteel: 0x9aa6b2,
  // —— 橡胶
  rubber: 0x1c1f24,
  belt: 0x26282d,
  // —— 玻璃/亚克力
  glass: 0xbfe9f2,
  // —— 管线与辅件
  hydraulic: 0x20364f,
  pneumatic: 0x2f6fd0,
  cooling: 0x2fa67a,
  cable: 0x141414,
  tray: 0x9aa3ad,
  // —— 液压/气动缸杆
  rod: 0xdfe6ec,
  // —— 光栅/警示
  safetyRed: 0xd93a2b,
  safetyYellow: 0xf2b705,
  // —— 熔融塑料 / 塑件
  melt: 0xf29a38,
  part: 0x9fe8ff,
  // —— 工装地面
  floor: 0x14181d,
  grid: 0x2b3640,
  floorLine: 0x00b8d4,
  // —— 界面
  warn: 0xff7a45,
  ok: 0x35d07f,
};

/** 材质预设：名称 -> 参数（models/materials.js 会据此构建共享材质） */
export const MATERIALS = {
  bodyPaint: { color: COLORS.bodyPaint, metalness: 0.35, roughness: 0.42 },
  bodyPaintDark: { color: COLORS.bodyPaintDark, metalness: 0.35, roughness: 0.45 },
  bodyPaintDeep: { color: COLORS.bodyPaintDeep, metalness: 0.4, roughness: 0.5 },
  accent: { color: COLORS.accent, metalness: 0.3, roughness: 0.32 },
  accentDeep: { color: COLORS.accentDeep, metalness: 0.35, roughness: 0.4 },
  baseDark: { color: COLORS.baseDark, metalness: 0.55, roughness: 0.6 },
  steel: { color: COLORS.steel, metalness: 0.85, roughness: 0.32 },
  steelDark: { color: COLORS.steelDark, metalness: 0.8, roughness: 0.45 },
  chrome: { color: COLORS.chrome, metalness: 1.0, roughness: 0.12 },
  brass: { color: COLORS.brass, metalness: 0.9, roughness: 0.3 },
  copper: { color: COLORS.copper, metalness: 0.9, roughness: 0.35 },
  screwSteel: { color: COLORS.screwSteel, metalness: 0.9, roughness: 0.28 },
  rubber: { color: COLORS.rubber, metalness: 0.1, roughness: 0.85 },
  belt: { color: COLORS.belt, metalness: 0.0, roughness: 0.9 },
  glass: { color: COLORS.glass, metalness: 0.0, roughness: 0.05, transparent: true, opacity: 0.18 },
  hydraulic: { color: COLORS.hydraulic, metalness: 0.2, roughness: 0.5 },
  pneumatic: { color: COLORS.pneumatic, metalness: 0.2, roughness: 0.5 },
  cooling: { color: COLORS.cooling, metalness: 0.2, roughness: 0.5 },
  cable: { color: COLORS.cable, metalness: 0.0, roughness: 0.8 },
  tray: { color: COLORS.tray, metalness: 0.75, roughness: 0.4 },
  rod: { color: COLORS.rod, metalness: 1.0, roughness: 0.08 },
  safetyRed: { color: COLORS.safetyRed, metalness: 0.2, roughness: 0.5 },
  safetyYellow: { color: COLORS.safetyYellow, metalness: 0.2, roughness: 0.45 },
  melt: { color: COLORS.melt, metalness: 0.0, roughness: 0.35, emissive: 0xff5a00, emissiveIntensity: 0.55 },
  part: { color: COLORS.part, metalness: 0.1, roughness: 0.25, transparent: true, opacity: 0.92 },
};

/** 图例（右下角展示） */
export const LEGEND = [
  { color: COLORS.bodyPaint, label: '机身喷涂（冷灰）' },
  { color: COLORS.accent, label: '品牌强调（青蓝）' },
  { color: COLORS.steel, label: '金属 / 传动件' },
  { color: COLORS.hydraulic, label: '液压管（高压）' },
  { color: COLORS.pneumatic, label: '气动管（低压）' },
  { color: COLORS.cooling, label: '冷却水路' },
  { color: COLORS.melt, label: '熔融塑料' },
  { color: COLORS.part, label: '塑件成品' },
];