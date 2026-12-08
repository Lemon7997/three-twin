/**
 * ============================================================
 * 机构运动学（纯数学，不依赖 THREE，便于解耦与单测）
 * 曲肘锁模机构：四点铰接在固定平面 (x,y) 内求解
 *   A  后模板铰点（固定）          y = +0.36
 *   B  十字头后铰点（沿 X 平移）    y = +0.36
 *   C  三角肘板（knee）
 *   D  前模板铰点（随动模板平移）   y = +0.36
 *   连杆：A-C（长 0.5）、C-B（长 0.4）、C-D（长 0.28）
 * 坐标 y 向上；装配到场景时绕 Z 轴 +90° 得到 (x 轴中心, y 轴向上)
 * ============================================================
 */

export const LINK = { AC: 0.5, CB: 0.5, CD: 0.3, y: 0.36 };

/**
 * 四点铰接曲肘：A 固定 / D 随动模板 / B 十字头(沿 X 平移) / C 三角肘板
 * 几何：A-C = CB、C-D = CD，A、B、D 同在 y 轴线上
 * 给定 xD 求满足 C-D 长度的十字头位置 xB（唯一旁支解，拉伸时 xD 增大、xB 减小）
 * @returns {{xB,xC,yC,s}} s = A 与 B 的距离
 */
export function solveToggle(xA, xD) {
  const { AC, CD, y } = LINK;
  const cb = AC; // |AC| = |CB|
  const dx = xD - xA; // ≥ 0：动模板在前方
  // C 在 A、D 的中垂线上
  const cxm = xA + dx / 2;
  const halfL = Math.hypot(AC * AC - (dx / 2) * (dx / 2), 0);
  const hD = Math.sqrt(Math.max(0, CD * CD - (cxm - xD) * (cxm - xD)));
  const yC = y + hD;
  const xC = cxm;
  // 由 |C-B| = cb 求 xB
  const q = cb * cb - (yC - y) * (yC - y);
  const xB = xC + Math.sqrt(Math.max(0, q));
  return { xB, xC, yC, s: xA - xB, halfL };
}

/**
 * 把解算结果应用到曲肘 Group
 * 内部结构：knee（原点 C，三角肘板 + C→D 端）、linkAC（A→C）、linkCB（A→B），
 * 连杆以“长度 1 朝 +X”建模，通过 rotation.z + scale.x 适配
 */
export function applyToggleLinks(toggle, sol, xA) {
  const L = LINK;
  const { knee, linkAC, linkCB, crossHead, rod } = toggle.userData;
  // 三角肘板：位于 C（A-C 连杆在 C 端点 + C-D 连杆折向模板）
  knee.position.set(sol.xC, sol.yC, 0);
  // 长杆 A→C
  const dxAC = sol.xC - xA;
  const dyAC = sol.yC - L.y;
  linkAC.position.set(xA, L.y, 0);
  linkAC.rotation.z = Math.atan2(dyAC, dxAC);
  linkAC.scale.x = Math.hypot(dxAC, dyAC) / (L.AC + 0.06);
  // 短杆 C→B（原建模为 A→B，此处由 B 端点指回 C）
  const dxCB = sol.xC - sol.xB;
  const dyCB = sol.yC - L.y;
  linkCB.position.set(sol.xB, L.y, 0);
  linkCB.rotation.z = Math.atan2(dyCB, dxCB);
  linkCB.scale.x = Math.hypot(dxCB, dyCB) / (L.CB + 0.05);
  // 十字头
  crossHead.position.set(sol.xB, L.y, 0);
  // 活塞杆：从油缸前端到十字头
  if (rod) {
    const x0 = xA - 0.44;
    const len = Math.max(0.05, sol.xB - x0);
    rod.position.set(x0, L.y, 0);
    rod.scale.x = len / 0.5;
  }
  return sol;
}