# 三段式设备产线 · Three.js 数字孪生

> 主题：**注塑机产线（160 t 液压肘杆式卧式注塑机 + 取件机械手 + 输送带）**
> 工艺顺序：**合模 → 注射 → 保压 → 冷却 → 开模 → 顶出 → 取件**
> 配色：**工业冷灰 + 品牌青蓝 + 安全黄**，深色地面环境，全屏 3D 为主体。

![总览](.shots/overview.png)

---

## 1. 运行

```bash
cd three-twin
npm install          # 仅首次
npm run dev          # 本地预览（Vite）
# → http://localhost:5173/
```

其他脚本：

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 开发服务器（HMR，默认 5173 端口） |
| `npm run build` | 生产构建到 `dist/` |
| `npm run preview` | 预览构建产物 |

浏览器要求：支持 WebGL2 的现代浏览器（Chrome / Edge / Firefox 最新版）。显卡较弱时程序会自动降级渲染档位（右下角显示的 `high / medium / low` 与实时 FPS）。

---

## 2. 怎么玩

| 操作 | 效果 |
| --- | --- |
| 左键拖拽 / 滚轮 / 右键拖拽 | 旋转 / 缩放 / 平移（OrbitControls，俯仰与缩放有限制，不会穿地） |
| 单击设备部件 | 高亮（emissive 脉冲）+ 镜头平滑聚焦，左下“部件信息”卡显示名称 / 所属工序 / 当前状态 |
| 单击空白 | 取消选中并复位镜头 |
| 左下工序条 | 点击任意工序直接跳转（演示单个动作） |
| 右下显示模式 | **内部透视（X-Ray）**：外壳半透明<br>**剖切**：料筒开盖 + 模具型腔可见，并自动转到剖口机位<br>**爆炸视图**：0–100% 滑杆，把各单元沿装配方向拉开 |
| 右下节拍控制 | 0.25× / 0.5× / 1× / 2× / 4× 倍速、暂停、单步、循环开关、复位视角、总览、机位预设 |
| 左上 | 设备名、当前工序、节拍进度条、已产件数 / 良品率（随仿真刷新） |
| 右上 | 工艺参数卡：三段料筒温度、模具温度、油温、注射/保压压力、锁模力、熔体轴向力、开合模速度、螺杆转速、实时功率 |

内部结构查看：勾选 **剖切** 后，料筒外层保温罩与整壳让位，露出 **半圆筒壁 + 掀起的翻盖 + 楔形剖面环带**，里面是带**三段式螺棱、止逆环**的螺杆与熔料柱；勾选 **内部透视** 可同时看到模具型腔、冷却水道、拉杆/肘杆等被包在外壳里的零件。

---

## 3. 目录结构

```
three-twin/
├─ index.html
├─ package.json
├─ src/
│  ├─ main.js                  // 入口：组装各模块、事件路由、渲染循环（脏检查）
│  ├─ config/                  // ★ 全部可调参数（配色 / 尺寸 / 节拍 / 工序 / 质量档）
│  │  ├─ theme.js              //   配色 + PBR 参数
│  │  ├─ dimensions.js         //   设备尺寸（米）、相机、裁剪面、预设机位
│  │  ├─ process.js            //   工序顺序 / 时长（节拍）/ 执行机构 / 工艺量
│  │  ├─ parts.js              //   部件注册表（名称、分类、所属工序、说明）
│  │  ├─ params.js             //   工艺参数的量程与显示格式
│  │  ├─ quality.js            //   渲染档位（阴影、像素比、动态分辨率）
│  │  └─ explode.js            //   爆炸视图分组与方向
│  ├─ core/                    // easing（缓动）、eventBus（模块间事件）
│  ├─ scene/
│  │  └─ SceneManager.js       // 渲染器 / 相机 / OrbitControls / 三点布光 / 地面环境 / 上下文丢失恢复
│  ├─ models/                  // ★ 程序化建模，按部件拆分，每个部件一个 Group
│  │  ├─ twinModel.js          //   总装 & applyState（把仿真状态映射成关节角度）
│  │  ├─ builder.js / groupBuilder.js / primitive.js / part.js   // 基础图元与实例化合批
│  │  ├─ materials.js          //   PBR 材质库 + shader 注入（高亮/压暗/X-Ray/剖切/熔料动画）
│  │  ├─ deviceMaterials.js    //   设备专属材质（喷涂、加热圈红热等）
│  │  ├─ baseFrame.js          //   机架底座
│  │  ├─ clampUnit.js          //   锁模单元：定/动模板、拉杆、双曲肘、顶针板、模具型腔
│  │  ├─ injectionUnit.js      //   注射单元：料筒（整壳/剖切壳/翻盖）、螺杆、加热圈、料斗、喷嘴、液压站、传动
│  │  ├─ aux.js                //   机械手、输送带、管线、线缆桥架、地面标线
│  │  ├─ safety.js             //   护栏、安全门（联锁）、安全光栅
│  │  └─ machine/kinematics.js //   机构运动学（肘杆放大比、螺杆行程等）
│  ├─ simulation/
│  │  └─ InjectionSimulator.js // ★ 状态机 + 工艺参数仿真（只发事件/状态，不碰 Three.js 对象）
│  ├─ interaction/
│  │  ├─ Picker.js             //   Raycaster 拾取（含实例化网格 part 映射）
│  │  ├─ CameraFocus.js        //   选中聚焦 / 复位 / 预设机位 Tween
│  │  └─ partIndex.js          //   Group ↔ partId 索引
│  └─ ui/                      // ★ 悬浮面板（纯 DOM + CSS，轻量半透明）
│     ├─ HUD.js / ParamCards.js / StepFlow.js / StepCard.js / ControlPanel.js / Legend.js / HoverTip.js
│     └─ styles.css
└─ .shots/                     // 本 README 引用的验证截图
```

数据流（单向解耦）：

```
InjectionSimulator ──state─▶ twinModel.applyState(state)    // 夹/注塑/顶出等关节动作
        │                        ▲
        └──event: 'state'──▶ HUD / ParamCards / StepFlow   // 面板刷新
        └──event: 'cycle'──▶ Toast（良品/不良品）
TwinModel ──event: 'select'──▶ CameraFocus / HUD            // 点击选中、聚焦
```

仿真模块**不导入 three**，也不持有任何 Mesh/Group 引用；场景只读取 `state`。

---

## 4. 如何改：设备 / 工序 / 配色 / 内部结构

### 4.1 换设备（尺寸与结构）

1. **尺寸**：`src/config/dimensions.js` 的 `DIM`（单位**米**）。料筒 `barrelX/barrelL/barrelR/barrelY`、模板 `fixedPlateX/movingPlateX0/movingPlateX1/plateH`、导柱 `tieBarX0/tieBarX1`、顶针 `ejector.*`、机械手 `robot.*`、料斗 `hopper.*` 都会直接驱动模型生成。
2. **相机尺度**：同一文件的 `CAMERA`（`near/far/fov/minDistance/maxDistance/minPolar/maxPolar`）。改大设备时记得同步 `far` 与 `maxDistance`。
3. **结构本身**：在 `src/models/` 下按部件文件改（例如把 `clampUnit.js` 的双曲肘换成直压式）。每个单元函数返回 `{ group, add }`，`twinModel.js` 负责总装。现有可选中 Group 的命名：`baseFrame / fixedPlaten / tieBars / movingPlaten / toggle / moldCore / ejector / clampUnit`、`barrel / screw / heaterBands / hopper / nozzle / meltFront / hydTank / driveTrain / injectionUnit`、`robot / conveyor / piping / cableTray / floor / safety`。
4. **爆炸视图分组**：`src/config/explode.js`，给新 Group 指定爆炸方向与距离。

> 想换成“产线”的其他设备：把 `models/twinModel.js` 当成总装模板，替换其中对 `createClampUnit / createInjectionUnit` 的调用即可，`main.js` 和 UI 不需要改动（部件登记仍在 `config/parts.js`）。

### 4.2 换工序顺序 / 节拍

编辑 `src/config/process.js` 的 `PROCESS_STEPS`：

```js
{
  id: 'inject',            // 唯一 id（也是状态机状态名）
  name: '注射', en: 'Injection',
  duration: 4,             // 秒 @1×（总和 = 一个节拍 ≈ 30 s）
  targets: ['screw', 'nozzle', ...],   // 本工序驱动的执行机构（点击选中联动 / 高亮）
  params: ['injectionPressure', ...],  // 参数卡里本工序强调的工艺量
  note: '一句话动作说明',
}
```

- **顺序** = 数组顺序；**节拍** = 各 `duration` 之和。界面左下工序条、顶部进度条、状态机全部由这份配置生成。
- 参数名与量程在 `src/config/params.js`；仿真数值的生成在 `src/simulation/InjectionSimulator.js` 的 `_updateParams()`。
- 关键帧/缓动曲线在 `src/core/easing.js`（`easeInOut` 等），各动作的起止值在 `twinModel.applyState()`。

### 4.3 换配色

编辑 `src/config/theme.js` 的 `COLORS`：`bodyPaint / accent / steel / hydraulic / pneumatic / cooling / melt / safetyYellow …`。
每个颜色对应一个共享 PBR 材质（`models/materials.js`），所有部件复用同一份材质实例 —— 改一处即可全局生效，右下角图例文字在 `ui/Legend.js`（想跟随配置的话直接读 `COLORS`）。

### 4.4 指定“想看的内部结构”（剖切 / 透视 / 爆炸）

- **剖切**：`models/injectionUnit.js` 里料筒分三层 —— `cover`（保温罩）、`fullShell`（整壳）、`halfShell`（剖切组：下半圆筒 + 可掀 40° 的翻盖 + 内侧熔料膜）以及 `cutRims`（剖面金属环带）。开关逻辑在 `twinModel.setCutaway()`；shader 侧的楔形裁剪在 `models/materials.js` 的 `uSlice / uInBarrel` 分支。
  想剖别的部件：给它单独建一个“整壳”和“剖切壳”两个 Mesh，材质注册进 `BARREL_CUT_SET`，并在 `setCutaway()` 里 `visible` 互换即可。
- **透视**：`models/materials.js` 的 `setXray()`，按材质名单把外壳材质临时改为半透明（`uXray` 在 shader 中让边缘更亮）。
- **爆炸**：`config/explode.js` + `materials/twinModel.setExplode(ratio)`。
- 剖切打开时镜头自动飞到“看得见剖口”的机位：`twinModel.revealInternals()` 返回建议的 `{ position, target }`，由 `CameraFocus.flyTo` 执行 —— 换设备时改这里即可。
- 每个部件的名称、分类、所属工序、说明：`config/parts.js`。
- `models/materials.js` 里的 `BARREL_CUT_SET`（参与楔形裁剪的料筒壳材质）与 `BARREL_CURTAIN_SET`（剖切时整体让位的加热圈/保温罩/熔料柱）决定剖切效果覆盖哪些材质。

---

## 5. 工程化说明

- **配置驱动**：配色 / 尺寸 / 节拍 / 工序顺序 / 质量档全部集中在 `src/config/`，代码里没有散落的魔法数字（尺寸一律米）。
- **性能**：
  - 静态几何用 `InstancedMesh` / 几何合批（`groupBuilder.js`），材质全局共享与复用；
  - **按需渲染**：`requestAnimationFrame` 每帧做脏检查（相机、仿真、tween、选中变化才 `render()`），静止时几乎零 GPU 开销；
  - 阴影只由**主方向光**投射，补光/环境光不投影；
  - 动态分辨率：帧率低于阈值自动降像素比并切换阴影档位（`config/quality.js`），右下角实时显示档位与 FPS。
- **健壮性**：`SceneManager` 监听窗口 `resize`（含像素比变化）与 `webglcontextlost / webglcontextrestored`（自动重建资源并恢复渲染）；页面隐藏（`visibilitychange`）时暂停 rAF 与仿真累加；仿真用 `clock.getDelta()` 累加时间，**节拍与帧率无关**，暂停/单步时暂停参数演化。
- **交互**：`OrbitControls` 限制 `min/maxPolar`、`min/maxDistance` 与平移范围；Raycaster 拾取支持实例化网格；聚焦 Tween 期间临时锁定控制器避免抖动，结束后恢复。

## 6. 验证记录

在本机 Chrome（1256×808 视口）实测：

- 总览页面全部模型加载、7 个工序按 28–30 s 节拍循环 ✅
- 点击料筒 → 高亮 + 聚焦 + 部件卡（名称 / 工序 / 当前状态）✅
- 剖切开关 → 料筒开盖，内部螺杆/熔料可见，自动转到剖口机位 ✅
- 内部透视 → 外壳半透明，模具型腔、拉杆、肘杆可见 ✅
- 面板温度/压力/节拍计数随仿真刷新；暂停/单步/倍速/循环可用 ✅
- 截图见 `.shots/overview.png`（另有 `cut_*.jpg` / `full_*.jpg` / `rev_*.jpg` 剖切调试过程图）