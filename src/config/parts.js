/**
 * 部件注册表：Group 的 partId -> 展示信息
 *  interaction 层点击后可查询名称、所属工序与说明
 */
export const PARTS = {
  baseFrame: { name: '机架底座', category: '结构', step: null, desc: '焊接钢结构机架：主纵梁 + 9 道横梁 + 地脚调平螺栓，承载锁模与注射两大单元。' },
  fixedPlaten: { name: '定模板（母模固定板）', category: '结构', step: 'clamp', desc: '固定母模与浇口衬套，承受锁模反力，四角嵌拉杆锁紧螺母。' },
  tieBars: { name: '四根拉杆（导柱）+ 后模板', category: '结构', step: 'clamp', desc: '导引动模板直线往复并传递锁模力；后模板安装锁模油缸。' },
  movingPlaten: { name: '动模板（公模移动板）', category: '结构', step: 'clamp', desc: '沿拉杆滑动，按缓动曲线完成开合模行程 0.93 m。' },
  toggle: { name: '双曲肘锁模机构 + 锁模油缸', category: '传动', step: 'clamp', desc: '四组双曲肘连杆 + 十字头 + 油缸，肘杆伸直时放大锁模力至 1600 kN。' },
  ejector: { name: '顶针板 + 顶针组', category: '传动', step: 'eject', desc: '顶针板由顶杆推动，5 根顶针推出塑件，弹簧阻尼回程。' },
  moldCore: { name: '模具型腔（公/母模芯）', category: '模具', step: 'cool', desc: '分型面 + 型腔 + 冷却水道（铜管），透明可看内部空腔。' },
  barrel: { name: '料筒 / 机筒', category: '注射', step: 'inject', desc: '内壁氮化处理的加热料筒，剖切时替换为半开壳可见内部。' },
  screw: { name: '螺杆（三段螺棱 + 止逆环）', category: '注射', step: 'inject', desc: '加料段大导程、压缩段渐变、计量段小导程；螺棱由螺旋管几何生成，注射时轴向推进，冷却时旋转塑化。' },
  heaterBands: { name: '料筒加热圈 ×6', category: '注射', step: 'inject', desc: '分段陶瓷加热圈，LED 温控，随料筒温度红热。' },
  hopper: { name: '料斗 + 进料喉管', category: '注射', step: 'inject', desc: '颗粒料重力下料，经喉管进入料筒加料段。' },
  nozzle: { name: '喷嘴', category: '注射', step: 'inject', desc: '熔体出口，注射阶段前移贴合模具浇口衬套。' },
  meltFront: { name: '熔融塑胶料柱', category: '物料', step: 'inject', desc: '料筒内熔料长度随螺杆位置变化，流动纹理由 shader 动画呈现。' },
  hydTank: { name: '液压油箱 + 泵站', category: '动力', step: null, desc: '液压油源 + 主泵 + 回油过滤器 + 液位视镜，为锁模与注射提供压力。' },
  driveTrain: { name: '伺服电机 + 减速机 + 同步带', category: '传动', step: 'cool', desc: '塑化驱动：伺服电机经减速机与同步带驱动螺杆旋转塑化。' },
  robot: { name: '直角坐标取件机械手', category: '辅助', step: 'pick', desc: '横梁 + 滑台 + 伸缩手臂 + 真空吸盘夹具，模区取件后放置输送带。' },
  conveyor: { name: '成品输送带', category: '辅助', step: 'pick', desc: '辊轮输送带，把塑件送往下道工序。' },
  piping: { name: '液压 / 气动 / 冷却管线', category: '辅助', step: null, desc: '液压高压管、回油管、气源管、模温机冷却水管，均按真实走向扫掠生成。' },
  cableTray: { name: '线缆桥架', category: '辅助', step: null, desc: '镀锌桥架 + 多股线缆，沿设备背面走线到机械手电柜。' },
  safety: { name: '安全防护（护栏 / 安全门 / 光栅）', category: '安全', step: null, desc: '模区安全门带联锁：冷却后期开启、合模前关闭；光栅光束颜色随状态切换。' },
  part: { name: '成型塑件', category: '物料', step: 'eject', desc: '本次成型的杯形塑件，经历顶出 → 顶出脱模 → 机械手取件 → 输送带。' },
  floor: { name: '车间地面 / 工位标线', category: '环境', step: null, desc: '工位安全标线与设备区黄线。' },
  injectionUnit: { name: '注射单元（整体）', category: '单元', step: 'inject', desc: '料筒、螺杆、加热圈、料斗、喷嘴、液压站与传动组成的整体。' },
  clampUnit: { name: '锁模单元（整体）', category: '单元', step: 'clamp', desc: '定/动模板、四拉杆、双曲肘机构与顶出机构组成的三板两柱结构。' },
};

export function getPartInfo(partId) {
  return PARTS[partId] || { name: partId, category: '其他', step: null, desc: '' };
}

/** 每个工序的“执行机构”清单（用于选中时提示） */
export const STEP_ACTUATORS = {
  clamp: ['动模板', '双曲肘', '拉杆'],
  inject: ['螺杆', '喷嘴', '加热圈'],
  hold: ['螺杆', '模具型腔'],
  cool: ['冷却水道', '螺杆塑化'],
  open: ['动模板', '双曲肘'],
  eject: ['顶针板', '塑件'],
  pick: ['机械手', '输送带', '塑件'],
};