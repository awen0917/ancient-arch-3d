# 华夏营造 · 中国古建筑三维鉴赏图谱

用 Three.js **程序化生成**中国古建筑木构模型，按专业类别、地域流派、营造体系、屋顶形制、朝代多维检索，配合结构拆解、构件热点与解说词，做一台可以走进去的"建筑博物馆"。

> 模型由代码实时构建，不依赖任何外部 GLB/GLTF 素材。每一片瓦垄、每一朵斗拱、每一条垂脊都是几何体算出来的。

---

## 亮点

| 能力 | 说明 |
| --- | --- |
| 15 种建筑原型 | 殿堂、圆攒尖、楼阁式塔、楼阁、园林厅堂、客家土楼、徽派民居、藏式宫堡、廊桥、石拱桥、密檐砖塔、崖构、碉楼、十字脊角楼、晋商堡院 |
| 程序化屋面 | 举折凹曲线 + 檐角起翘，支持庑殿 / 歇山 / 悬山 / 硬山 / 攒尖 / 卷棚 / **盔顶**，瓦垄纹理由 Canvas 生成 |
| 结构拆解 | 按营造单元纵向分层展开：单层建筑按台基→柱网→墙体→梁架→斗拱→屋面→脊饰归零堆叠；多层建筑按楼层成套分离，带序号标签、引导虚线与相机自适应 |
| 构件热点 | 3D 光点与右侧解说词双向联动，点击自动聚焦对应构件 |
| 语音导读 | Web Speech API 中文朗读，按章节连续播放、暂停、跳章、四档语速与音色下拉选择；朗读时自动压低背景配乐 |
| 精细模型 | 瓦垄法线贴图、实体檐口瓦当、卷杀柱身、弓形斗拱、挤出鸱吻、槅扇棂花与裙板门钉、藏式倒梯形窗与三重窗楣、徽派砖雕门楼与鹊尾马头墙、风雨桥分水尖与三座塔亭、迎客松云片针叶簇 |
| 连接节点 | 柱头榫卯（栌斗/柱头枋/雀替/额枋出头）、逐朵对柱的斗拱、檐檩-檐椽-飞椽-望板承托、梁头/驼峰/蜀柱、楔形拱石与敞肩拱、地栿-望柱-透雕栏板 |
| 特色构造 | 摩尼殿四面抱厦十字平面、保国寺瓜棱柱与三藻井、三清殿上昂斜撑、应县木塔真假门窗交替与平坐栏杆、土楼内环祖堂、密檐塔十二边形叠涩、盔顶四戗脊收束 |
| 五种机位 | 全景、正立面、侧立面、俯瞰、檐下特写，带平滑过渡 |
| 昼夜氛围 | 日间 / 暮色 / 夜色三套天空、雾色、光照与浮尘参数 |
| 天气状态 | 晴朗 / 烟雨 / 落雪 / 云岚四态，与昼夜自由叠加；斜落雨丝、飘雪与低空浮雾均由粒子实时演算 |
| 表面雨雪物理 | 按三角形法线识别朝上表面：落雪时沿重力方向逐层堆积成积雪（随拆解单元同步移动），烟雨时屋面泛湿反光并在表面激起扩散水圈与弹跳水珠 |
| 意境配乐 | Web Audio 程序化合成五声音阶古风乐，24 座建筑各有专属乐像（黄钟雅乐、禅林钟磬、琴箫清音、雪域诵钵等）；随天气与昼夜实时调制音色、节奏、混响并叠加雨声/风声，朗读时自动压低音量 |
| 形制图谱 | 八种屋顶的 SVG 线稿对照，直接点击筛选实例 |
| 性能优化 | 叠加层渲染直控 DOM（零逐帧响应式重渲染）、材质释放、积雪按单元合批、自适应分辨率与阴影、后台标签暂停渲染 |
| 24 座代表建筑 | 太和殿、佛光寺东大殿、晋祠圣母殿、祈年殿、应县木塔、远香堂、滕王阁、陈家祠、承启楼、承志堂、布达拉宫、程阳永济桥、赵州桥、大成殿、独乐寺观音阁、摩尼殿、嵩岳寺塔、保国寺大殿、三清殿、岳阳楼、故宫角楼、悬空寺、开平碉楼、乔家大院 |

---

## 效果预览

程序化生成的模型实拍（无外部模型素材）：

| 太和殿 | 祈年殿 | 应县木塔 |
| --- | --- | --- |
| ![太和殿](docs/preview/taihedian.png) | ![祈年殿](docs/preview/qiniandian.png) | ![应县木塔](docs/preview/yingxian.png) |

| 承启楼 | 程阳永济桥 | 布达拉宫 |
| --- | --- | --- |
| ![承启楼](docs/preview/tulou.png) | ![程阳永济桥](docs/preview/chengyangqiao.png) | ![布达拉宫](docs/preview/budala.png) |

| 嵩岳寺塔 | 岳阳楼 | 故宫角楼 |
| --- | --- | --- |
| ![嵩岳寺塔](docs/preview/songyuesi.png) | ![岳阳楼](docs/preview/yueyanglou.png) | ![故宫角楼](docs/preview/jiaolou.png) |

| 悬空寺 | 开平碉楼 | 乔家大院 |
| --- | --- | --- |
| ![悬空寺](docs/preview/xuankongsi.png) | ![开平碉楼](docs/preview/kaiping.png) | ![乔家大院](docs/preview/qiaojiayuan.png) |

![太和殿结构拆解](docs/preview/explode-taihedian.png)

![乔家大院结构拆解](docs/preview/explode-qiaojiayuan.png)

### 深链接

可直接分享某座建筑或某个拆解 / 机位 / 昼夜 / 天气视图：

```
http://localhost:5173/#yingxian
http://localhost:5173/?explode=100#taihedian
http://localhost:5173/?explode=80&view=front&tod=day#qiniandian
http://localhost:5173/?weather=snow&tod=night#yueyanglou
```

参数说明：`explode` 拆解百分比（0–100）、`view` 机位（`hero/front/side/top/detail`）、`tod` 昼夜（`day/dusk/night`）、`weather` 天气（`clear/rain/snow/fog`）。

---

## 快速启动

### 只需要前端（最快）

```bash
npm install
npm run dev
```

打开 <http://localhost:5173>。后端未启动时会自动使用内置数据，功能完整。

### 前端 + Python 数据服务

```bash
# 终端 1：启动后端
python -m pip install -r server/requirements.txt
python -m uvicorn main:app --app-dir server --reload --port 8000

# 终端 2：启动前端
npm run dev
```

Vite 已把 `/api` 代理到 `http://127.0.0.1:8000`。后端接口文档见 <http://localhost:8000/docs>。

### 生产构建

```bash
npm run build
npm run preview
```

---

## 目录结构

```
ancient-arch-3d/
├── index.html
├── package.json
├── vite.config.ts
├── src/
│   ├── App.vue                       总布局与筛选状态
│   ├── types.ts                      数据模型
│   ├── data/atlas.ts                 数据加载（API 优先，本地降级）
│   ├── composables/
│   │   └── useNarration.ts           Web Speech API 章节导读与音色管理
│   ├── engine/
│   │   ├── SceneManager.ts           场景 / 相机 / 光照 / 昼夜天气 / 拆解动画 / 粒子 / 自适应性能
│   │   ├── ArchitectureFactory.ts    15 种建筑原型组装 + 材质配色
│   │   ├── explode.ts                营造单元拆解规划（楼层切片 / 归零堆叠 / 热点归属）
│   │   ├── textures.ts               Canvas 程序化纹理（瓦、木、石、夯土、彩画）
│   │   ├── weatherEffects.ts         建筑表面积雪合批与雨滴溅射水花
│   │   ├── ambientMusic.ts           Web Audio 程序化五声音阶意境配乐
│   │   └── geometry/
│   │       ├── roof.ts               举折曲面 / 四坡 / 攒尖 / 卷棚 / 盔顶
│   │       ├── dougong.ts            斗拱原型（兼容旧调用）
│   │       ├── joints.ts             连接节点：柱头榫卯、斗拱层叠、檐椽承托、梁架、楔形拱石、平坐、石栏
│   │       ├── details.ts            卷杀柱、弓形拱、鸱吻、槅扇、松树、石狮
│   │       ├── platform.ts           台基、须弥座、栏杆、圆台
│   │       └── ornaments.ts          正脊、垂脊、鸱吻、脊兽、宝顶
│   ├── components/
│   │   ├── AppHeader.vue
│   │   ├── FilterRail.vue
│   │   ├── ViewerStage.vue
│   │   ├── StructurePanel.vue
│   │   ├── TimelineBar.vue
│   │   └── RoofAtlas.vue
│   └── styles/main.css
└── server/
    ├── main.py                       FastAPI 接口
    ├── requirements.txt
    └── data/architectures.json       唯一数据源（前后端共用）
```

---

## 分类体系

**专业类别（10）**：宫殿、坛庙、宗教、园林、民居、楼阁、古塔、桥梁、祠堂、文庙

**地域流派（9）**：燕冀、晋中、江南、徽州、岭南、闽南、青藏、西南、中原

**营造体系（4）**：官式营造、民间营造、文人园林、少数民族

**屋顶形制（8）**：庑殿、歇山、悬山、硬山、攒尖、卷棚、碉楼平顶、盔顶

**朝代时间轴**：隋唐 → 宋辽 → 元 → 明 → 清 → 近现代

---

## 连接节点设计

模型的可信度主要来自构件交接处，而不是单体轮廓。`src/engine/geometry/joints.ts` 把每处节点做成可复用构造：

| 节点 | 构造 |
| --- | --- |
| 柱头 | 柱盘 → 栌斗（斗底/斗腰/斗耳 + 十字槽）→ 柱头枋 → 雀替 → 额枋出头卷杀 |
| 斗拱 | 栌斗 → 泥道拱 → 华拱 → 瓜子拱 → 令拱 → 耍头 → 替木；按柱位逐朵定位，宽度受柱距约束 |
| 檐下 | 檐檩 → 檐椽 → 飞椽 → 连檐 → 望板；椽子按举折曲线分段贴合，攒尖顶用放射椽与环檩 |
| 梁架 | 梁头出头、驼峰、蜀柱逐层抬升承檩 |
| 石作 | 地栿 → 望柱 → 透雕栏板 → 扶手；赵州桥用逐块楔形拱石与带敞肩洞的拱背填料 |
| 楼阁 | 悬挑梁 + 铺板 + 平坐斗拱 + 勾栏，把层间连成整体 |

### 结构拆解设计

早期版本按 8 个功能层向四个方向平移，会导致屋架与檐椽分离、柱身与柱头错位、多层建筑变成"千层饼"。现在改为 `src/engine/explode.ts` 统一规划**营造单元**：

- **单层原型**（殿堂、园林、民居、土楼、宫堡、桥、堡院）：按承重顺序归零堆叠，层底面落在上一层顶面 + 间隙，零交叠；`eave-support`（檐椽望板）与 `eave-tiles`（瓦当）自动随屋面走，马头墙压顶随墙体走。
- **多层原型**（塔、圆攒尖、楼阁、密檐塔、碉楼、角楼、崖构）：按楼层带切片，柱身/柱础/柱头/斗拱按同一柱位锚点判定楼层，屋面按檐口高度判定，保证同一楼层成套移动；塔刹与宝顶单独成层。
- **可视化**：每层带序号标签牌与虚线引导，拆解时隐藏环境配景，相机自动拉远并抬高视点以容纳完整展开图；3D 热点按所属单元同步偏移。

### 天气与意境氛围设计

昼夜（`day / dusk / night`）与天气（`clear / rain / snow / fog`）正交叠加，界面右上角可自由组合，也可通过深链接直达。

- **大气层**：`SceneManager.ts` 用一张调制表统一换算天空渐变、雾色与密度、日照/环境/轮廓光、曝光与浮尘，颜色经 `setTargetAtTime` 式插值平滑过渡，切换不闪断。
- **粒子层**：斜落雨丝、飘雪与低空浮雾由独立粒子系统实时演算，只更新启用的那一套。
- **表面物理**：`weatherEffects.ts` 按三角形法线识别朝上表面，落雪时沿重力抬升堆积成积雪、雨时屋面泛湿反光并在落点激起扩散水圈与上跳水珠；积雪按拆解单元合批，随分层展开同步移动。
- **意境配乐**：`ambientMusic.ts` 用 Web Audio 实时合成五声音阶古风乐，24 座建筑各有专属乐像；天气改变明暗度、混响、节奏与雨声/风声层，朗读时自动压低音量。全离线、无音频素材依赖。

### 性能设计

- 叠加层（热点、拆解序号）由渲染循环直控 DOM 样式，不写入 Vue 响应式、不触发逐帧组件重渲染。
- 切换建筑时释放旧几何与材质（纹理由全局缓存复用），避免长时间浏览累积泄漏。
- 按帧耗时自适应像素比（1.5 ↔ 1）与阴影贴图（1024 ↔ 512）；标签页隐藏时暂停渲染循环，切回后恢复。

---

## 数据模型

`server/data/architectures.json` 是唯一数据源，前端通过 `import` 直接读取，后端通过 FastAPI 提供接口。每座建筑包含：

```jsonc
{
  "id": "taihedian",
  "name": "太和殿",
  "category": "palace",       // 专业类别
  "region": "yanji",          // 地域
  "system": "official",       // 营造体系
  "roof": "wudian",           // 屋顶
  "archetype": "hall",        // 对应程序化建模原型
  "palette": "imperial",      // 材质配色
  "bays": 11, "depth": 5, "stories": 1, "doubleEave": true,
  "summary": "...", "lead": "...",
  "facts": [{ "label": "面阔", "value": "..." }],
  "narration": [{ "title": "...", "text": "..." }],
  "hotspots": [{ "title": "...", "layer": "roof", "position": [x,y,z], "text": "..." }]
}
```

### 新增一座建筑

1. 在 `architectures.json` 中追加一个对象；
2. `archetype` 选现有 15 种之一，或实现新的 builder 并注册到 `ArchitectureFactory.ts` 的 `BUILDERS`；
3. `hotspots[].layer` 必须是 `platform / column / beam / bracket / roof / ornament / wall / arch` 之一；
4. `hotspots[].position` 使用模型局部坐标（建筑中心为原点，地台顶面约 y=0.9）。

---

## 后端 API

| 接口 | 说明 |
| --- | --- |
| `GET /api/atlas` | 完整图谱（前端启动首选） |
| `GET /api/meta` | 分类元数据 |
| `GET /api/architectures` | 多条件筛选（category / region / system / roof / year_min / year_max / q） |
| `GET /api/architectures/{id}` | 单座建筑详情 |
| `GET /api/narration/{id}` | 解说词 |
| `GET /api/hotspots/{id}` | 结构热点 |
| `GET /api/search?q=` | 关键词检索 |

---

## 说明

- 模型为**基于形制特征的程序化示意重建**，用于鉴赏与结构认知，不等同于文物测绘成果；尺寸与做法按典型形制归纳。
- 纹理、彩画、脊兽均为算法生成的抽象表达，不对应具体文物的原样复原。
- 文字解说参考公开的建筑史通识整理，力求准确，如有专业出入欢迎修正数据源。
- 语音导读使用浏览器内置语音合成，中文音色由系统决定，可在播放器中下拉选择；Chrome / Edge 支持最佳，需点击播放按钮触发。不支持的浏览器会自动隐藏播放器，不影响其余功能。
- 意境配乐与天气/表面雨雪效果均为浏览器端实时程序生成，不加载任何外部音频或模型素材；配乐默认关闭，需点击右上角「♪」按钮开启（浏览器自动播放策略要求用户主动触发）。

技术栈：Vue 3 + TypeScript + Vite + Three.js + Web Audio + FastAPI。
