/**
 * ============================================================
 * 执行机构注册表（部件标签 → 关键 Object3D）
 *  - 传动件跟随执行机构联动时（如丝杠随模板、回转件随螺杆）按标签取引用
 *  - 未注册时返回 null，调用方自行兜底（不抛错）
 * ============================================================ */
const REG = new Map();

export function registerActuator(partId, obj) {
  REG.set(partId, obj);
  return obj;
}

export function getActuator(partId) {
  return REG.get(partId) || null;
}

export function actutorsOf(partIds) {
  return partIds.map((id) => REG.get(id)).filter(Boolean);
}