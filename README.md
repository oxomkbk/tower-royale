<div align="center">

**软趴趴小黑屋Ai资源网：[https://human.rlybtd.com/](https://human.rlybtd.com/)**

# 云巅逐鹿 · Tower Royale

**苍澜神域 3D 大逃杀 · 20 人云巅生存战**

你和 19 名本地 AI 从峡谷各处出发：拾取物资、躲避紫风暴、争夺天赐宝匣，用六位英雄的连招与绝技活到最后。

![Three.js](https://img.shields.io/badge/Three.js-r187-black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF)
![WebGL2](https://img.shields.io/badge/WebGL-2.0-red)
![Battle Royale](https://img.shields.io/badge/battle%20royale-20%20players-orange)
![Heroes](https://img.shields.io/badge/heroes-6-red)
![MIT](https://img.shields.io/badge/license-MIT-green)
![Node](https://img.shields.io/badge/Node.js-20.19%2B-339933)

[中文](#中文) · [English](#english)

</div>

<p align="center">
  <a href="screenshot/01-canglan-lobby.jpg"><img src="screenshot/01-canglan-lobby.jpg" alt="苍澜神域主大厅与 3D 云巅逐鹿入口" width="100%"></a>
</p>

<p align="center"><sub><b>主大厅</b> — 选择「3D 模式 · 云巅逐鹿」进入选角<br>Main Lobby — enter the 3D Cloud Highlands mode</sub></p>

---

# 中文

> 在浏览器里玩的第三人称 3D 大逃杀：你和 19 名本地 AI 从峡谷各处出发，收集物资、躲避风暴、争夺天赐宝匣，最后一人获胜。
> 单机本地 AI，无需联网对战；同一份代码还保留《苍澜神域》的 5v5 模式，本 README 聚焦 3D 大逃杀「云巅逐鹿」。

## ✨ 20 人逐鹿生存

- **20 人各自为战** — 你 + 19 名 AI；20 个出生点至少相距 13 米，每人 6.5 米内都有可步行到达的地面物资。对手从六种英雄中轮换，姓名后附独立代号。
- **安全区与风暴** — 白圈标出下一安全区，紫色风暴持续扣血；小地图红点标出附近对手，闪动光圈表示交战，金边标出锁定目标；塔与山体可以挡箭。
- **物资与天赐宝匣** — 蓝色物资给护盾、金色给伤害加成、绿色给药品、紫色给剑气；击败对手回复生命。第一只天赐宝匣在开局 17 秒后降落，到金色标记旁等它落地，按 `F` 补满灵甲与剑气，并获得一瓶药和一级武器强化；附近对手也会来抢。
- **英雄生命** — 新手 / 普通 / 困难：剑尘、月影、逐光、镇岳、雷隼为 660 / 580 / 510，凌霄为 710 / 630 / 560；对手基础生命 330（凌霄 380）。玩家 `C` 一次恢复最大生命 45%，击败对手恢复 18%。
- **护体与恢复** — 1 秒内连续受击累计达到 100 点时，护体减伤 45% 持续 1.25 秒，冷却 9 秒；风暴伤害直接扣血。逐鹿生存中脱战 5 秒后每秒回复 4%，最多回到 70%。
- **自动操作与陪练** — 按 `O` 随时接管或交回 AI，保留当前动作、锁敌、朝向与预输入；自动操作会权衡附近威胁、残血目标与范围技能覆盖人数，也可能输掉对局。自由探索中按 `T` 召唤陪练、按 `G` 切换路线。

## 🗡️ 六位英雄

| 英雄 | `X` 起手 | 命中后再按 `X` 追招 | 满气按 `R` |
| :--- | :--- | :--- | :--- |
| **剑尘** | 御剑诀 · 七剑轰击 | 踏剑 · 斜步近身，横斩积一层鸣刃 | 万剑归宗 · 周身三轮剑雨 |
| **月影** | 瞬影斩 · 突袭穿阵 | 回影 · 沿来路折返，追斩沿途敌人 | 镜月千刃 · 交叉斩击两次 |
| **凌霄** | 震岳 · 震退敌人并回复灵甲 | 穿云 · 追上退开的对手，突刺挑飞 | 龙震九霄 · 群体挑飞并回甲 |
| **逐光** | 焚星矢 · 火羽穿透 | 退羽 · 后跳发射三箭，按住左右可侧跳 | 天火流星 · 指定位置落下三波火雨 |
| **镇岳** | 撼地 · 跃向落点重砸 | 裂岩 · 踏步抡锤，命中回复 30 点灵甲 | 山神镇海 · 两段地震，逐段回甲 |
| **雷隼** | 迅雷 · 雷弩贯穿并消耗体力 | 弧闪 · 侧移放电，最多连锁三个敌人 | 惊霆 · 三轮雷暴削减体力 |

- `X` 命中且未被格挡时，技能键亮起青色倒计时：2.25 秒内站在地面再按 `X`，消耗 12 点体力发动追招；原冷却继续倒数。
- **极限闪避**：迎着攻击按 `V` 成功触发完美闪避，缩短绝技剩余冷却 2.5 秒，接下来 2.4 秒内第一击伤害 +55%。
- **连招接口**：第四斩挑飞后轻按 `Space` 接「落星」；极限闪避后靠近对手按左键 / `J` 触发「回锋」。

## ⚔️ 六种交手方式

- **振刀反击** — 面向对手，在近战命中前最后 0.29 秒按 `Q` 振刀；看到反击提示后 0.86 秒内按左键 / `J` / 触屏「斩」，仍要对准原攻击者并留意距离与掩体。振掉飞箭可蓄鸣刃，但不会开启近战反击。
- **穿插连招** — 例如凌霄「普攻 → 震岳 → 穿云 → 继续普攻」：前三段普攻命中后 0.46 秒内按 `X`，技能命中同一人后 0.85 秒内再按 `X`；近战二段命中后可在 0.81 秒内接回下一段普攻。二段被挡、打空或改攻他人会失去续斩。
- **破绽追击** — 近身让对方挥空，或持续举盾扛住第三、四刀且未破防；看到「破绽追击」时 0.55 秒内朝原攻击者按左键 / `J`，向前抢步并额外获得剑气、减少 0.65 秒绝技冷却。
- **金色二段** — 普攻或普通箭命中后 0.46 秒内出 `X`，让第一段技能打中同一人；也可先触发鸣刃，在 4 秒内使用二段。等按键亮金边，松开再按 `X`，消耗 12 点体力；二段窗口 2.25 秒。
- **鸣刃** — 近战与普通箭有效命中积一层，振刀或极限闪避直接蓄到两层；两次蓄势间隔最多 2.4 秒。第三层触发六枚刃羽，恢复至多 16 点体力，绝技冷却缩短 1 秒。
- **场景反馈** — 石面会掀起碎板，河道推开浪花，风压压弯草叶、吹起落花；六位英雄的技能会在落点留下晶莲、月蝶、龙鳞、灼羽、黑岩或雷晶，走过时再次亮起。

## 🔊 战场声音

- 进入游戏后第一次点击或按键开启音频；3D 模式按 `P` 打开暂停与「声音」面板，可试听当前英雄的振刀、连招、语音和大招。
- 「英雄语音」单独控制出招、受击与战斗台词；主音量、战斗音效、配乐、环境音可分别调整，刷新后保留。
- 近战有挥空短喝、衣料、破风、兵器接触、甲胄撞击、格挡与终结等多层实录音效；连续射击保留间隔，同一时刻只突出一句台词。

## 📸 截图

<p align="center"><sub>实机截图，包含界面。<br>Captured from the running game, including the UI.</sub></p>

<table>
  <tr>
    <td width="50%">
      <a href="screenshot/02-cloud-highlands.jpg"><img src="screenshot/02-cloud-highlands.jpg" alt="云巅地图" width="100%"></a>
      <br><sub><b>云巅地图</b> — 樱花峡谷、莲台与风眼<br>Cloud Highlands — canyon, terraces and wind eyes</sub></td>
    <td width="50%">
      <a href="screenshot/03-hero-jianchen.jpg"><img src="screenshot/03-hero-jianchen.jpg" alt="剑尘 · 选角与探索" width="100%"></a>
      <br><sub><b>剑尘</b> — 选角与 3D 探索<br>Jianchen — hero selection and 3D exploration</sub></td>
  </tr>
  <tr>
    <td width="50%">
      <a href="screenshot/04-moonlit-terrace.jpg"><img src="screenshot/04-moonlit-terrace.jpg" alt="月夜莲台" width="100%"></a>
      <br><sub><b>月夜莲台</b> — 自由探索与 3D 界面<br>Moonlit Terrace — free exploration HUD</sub></td>
    <td width="50%">
      <a href="screenshot/05-spirit-gate.jpg"><img src="screenshot/05-spirit-gate.jpg" alt="灵门" width="100%"></a>
      <br><sub><b>灵门</b> — 3D 世界中的传送与机关<br>Spirit Gate — portals and mechanisms in the 3D world</sub></td>
  </tr>
  <tr>
    <td width="50%">
      <a href="screenshot/06-step-leisun.jpg"><img src="screenshot/06-step-leisun.jpg" alt="雷隼 · 连击与追击" width="100%"></a>
      <br><sub><b>雷隼 · 连击</b> — 20 人存活、第 1 圈倒计时与鸣刃追击<br>Leisun — 20 alive, ring-one countdown and Blade Resonance</sub></td>
    <td width="50%">
      <a href="screenshot/07-step-yueying.jpg"><img src="screenshot/07-step-yueying.jpg" alt="月影 · 交锋" width="100%"></a>
      <br><sub><b>月影 · 交锋</b> — 20 人战场中的三连击与技能对拼<br>Yueying — a three-hit exchange in the 20-player arena</sub></td>
  </tr>
</table>

<p align="center">
  <a href="screenshot/08-exploration.jpg"><img src="screenshot/08-exploration.jpg" alt="剑尘 · 自由探索" width="100%"></a>
</p>

<p align="center"><sub><b>剑尘 · 自由探索</b> — 六连击、青鸾祝福与玄武守卫<br>Jianchen — six-hit combo, Qingluan blessing and the Xuanwu guardian</sub></p>

## 🚀 快速开始

环境：**Node.js 20.19+ / 22.12+**，支持 **WebGL2** 的现代浏览器。首次加载会读取本地资源，请等待进度条走完。

**方式一：双击 `启动3D云巅逐鹿.cmd`（推荐）**

- 首次运行自动 `npm install`；`dist/` 缺失时自动构建。
- 打开 `http://127.0.0.1:5191/#wild`；默认选中「逐鹿生存」，点击「进入 20 人战场」开局，也可以切到「自由探索」。
- 想从主大厅进入（同时可玩 5v5）：双击 **`启动苍澜神域.cmd`**，打开 `http://127.0.0.1:5191/`。
- 请保持命令行窗口开启，按 `Ctrl+C` 停止。

**方式二：开发模式**

```bash
npm install
npm run dev
# 打开终端提示的地址并加 #wild，例如 http://127.0.0.1:5173/#wild
npm run build
npm run preview
```

## 🎮 操作

| 操作 | 键鼠 | 触屏 |
| :--- | :--- | :--- |
| 移动与环视 | `WASD` 移动，`Shift` 疾跑，鼠标环视，滚轮调视距 | 左侧摇杆移动，右侧滑动转向 |
| 跳跃 / 滑翔 / 坠击 | `Space` 跳跃；下落时按住 `Space` 展开羽翼；离地超过 2.6 米时松开瞄准并按左键坠击 | 「跃」/「坠」 |
| 近战四连 | 按住左键或 `J` 打出四段连斩，第四斩挑飞人形对手 | 按住「斩」 |
| 弓箭 | 右键瞄准，左键射箭 | 点「弓」切换 |
| 锁敌 / 飞索 | `Tab` 锁定或解除；2.5–22 米内按 `E` 拉近身位或登台 | 锁定按钮 / 「索」 |
| 防守 | `V` 闪避；`Q` 格挡；来刀前 0.29 秒内起手可振刀 | 「闪」/「挡」 |
| 资源 | `F` 拾取，`C` 用药 | 「拾」/「药」 |
| 绝技 / 追招 / 大招 | `X` 绝技，命中后再按 `X` 追招，满气按 `R` | 命中后再点一次亮起的技能图标 |
| 操作交接 / 陪练 / 路线 | `O` 自动与手动切换，`T` 召唤陪练，`G` 切换路线 | 对应按钮 |
| 地图 / 暂停 / 声音 | 按住 `M` 看地图；`P` 或 `Esc` 暂停、重选或返回大厅；3D 暂停里可调声音 | 左上角暂停 |

## 📦 物资与生存规则

| 颜色 | 作用 |
| :--- | :--- |
| 蓝色 | 护盾 / 灵甲 |
| 金色 | 伤害加成 |
| 绿色 | 药品 / 恢复 |
| 紫色 | 剑气 |

- 天赐宝匣：开局 17 秒后第一只开始降落；按 `F` 补满灵甲与剑气，获得一瓶药和一级武器强化。
- 击败对手回复生命；塔与山体可作掩体；生存模式与 5v5 战绩分开，不写入 5v5 排行与回放。
- 自由探索可挑战巨龙「烬霄」、六处灵兽营地、寻印与狩猎；选角可切换「星潮大典」「流霞仙境」「樱花秘境」三套光景。

## 🧱 技术栈与结构

| 层 | 技术 |
| :--- | :--- |
| 渲染 | Three.js r187 · WebGL2 · GLSL · PBR / HDR / 阴影 / 布料 |
| 构建 | Vite 8 |
| 模型与动画 | GLB 资产 · meshoptimizer · UAL 动作库 |
| 游戏逻辑 | 独立 `src/wild`：角色控制、战斗、物资、缩圈、寻路、结算、AI |
| 声音 | 本地 OGG 实录音效 · WebAudio · 英雄语音与分轨音量 |
| 运行环境 | Node.js 20.19+；纯静态前端，无后端、无联网对战 |

| 目录 | 职责 |
| :--- | :--- |
| `src/wild/` | 3D 模式 / 逐鹿生存：角色、连招、绝技、物资、风暴、AI、界面 |
| `src/audio/`、`public/sound/` | 战斗音效、配乐、英雄语音与 3D 音效分轨 |
| `src/game/`、`src/sim/` | 对局流程、战斗、AI、地图、视野等通用逻辑 |
| `src/render/` | 角色、场景、特效、天空、反射、布料与性能管线 |
| `src/ui/` | 大厅、选角、HUD、地图、结果、英雄工作室与设置 |
| `src/data/` | 英雄 / 物品 / 规则数据 |
| `public/assets/` | 模型、贴图、HDR、头像、画廊与字体 |
| `dist/` | 预构建产物，启动器直接预览 |
| `screenshot/` | README 截图 |
| `启动3D云巅逐鹿.cmd` | 直接进入 3D 选角页（20 人逐鹿生存） |
| `启动苍澜神域.cmd` | 进入主大厅（5v5 与 3D 入口） |
| `CREDITS.md` | 素材、音乐与音效来源及许可 |

## 📄 许可与素材

- 代码以 **MIT License** 开源，详见 [LICENSE](LICENSE)。
- 角色骨架、动作库、VRoid 示例模型、贴图、HDR 天空与音效来源见 [CREDITS.md](CREDITS.md)；大部分为 CC0 或 SIL OFL，未使用商业游戏素材。
- 本仓库只包含运行与构建游戏所需的关键文件：源码、`public/` 资源、预构建 `dist/`、启动器、README、素材许可与音频制作脚本。

---

# English

**Tower Royale — Cloud Highlands Battle Royale (20 players)**

A real-time, third-person 3D battle royale in the browser: you and 19 local AI drop into the canyon, loot supplies, outrun the purple storm, fight for the Celestial Chest and be the last one standing. Six heroes, six combat techniques, a full sound stage and local AI — no online multiplayer required.

This is the 3D battle-royale mode of *Canglan Sanctuary*; the same codebase also keeps the original 5v5 mode. This README focuses on Tower Royale.

## Highlights

- **20-player survival** — you versus 19 local AI; 20 spawn points at least 13 m apart, ground loot within 6.5 m, and opponents rotating across all six heroes.
- **Safe zone and storm** — a white ring marks the next safe zone, the purple storm drains health, red dots mark nearby enemies, a pulsing ring marks active fights and a gold border marks your locked target; towers and mountains block arrows.
- **Loot and the Celestial Chest** — blue gives shields, gold gives damage, green gives medicine, purple gives sword energy; kills heal. The first Celestial Chest descends 17 seconds into the match; wait by its gold marker and press `F` to refill armor and sword energy, gain a potion and a +1 weapon upgrade.
- **Six heroes** — Jianchen, Yueying, Lingxiao, Zhuguang, Zhenyue and Leisun, each with an `X` opener, an `X` follow-up on hit, and an `R` ultimate.
- **Six combat techniques** — parry counter (`Q` within 0.29 s, counter within 0.86 s), combo weaving, opening pursuit, golden follow-up, Blade Resonance and environment reactions (stone slabs, river spray, bending grass, falling petals).
- **Sound stage** — press `P` in 3D mode to open pause and the Sound panel; preview hero parries, combos, voice lines and ultimates. Hero voice, combat SFX, music and ambience have separate volume controls saved in the browser.
- **Auto-play and sparring** — press `O` to hand over or retake control at any time; `T` summons a sparring partner and `G` switches routes. Auto-play shares the same rules and can lose.
- **Explorable world** — cherry canyon, lotus terraces, stone towers and moonlit skyline; challenge the dragon Jinxiao, six beast camps, seal hunting and route trials, with three lighting sets.
- **Stack** — Three.js r187 + Vite 8 + meshoptimizer, GLB assets, UAL animation, PBR/HDR, shadows, cloth, local OGG sound effects and WebAudio; target 60 FPS at 1080p.

## Quick Start

Requires **Node.js 20.19+ / 22.12+** and a **WebGL2** browser.

Double-click **`启动3D云巅逐鹿.cmd`** — it installs dependencies on first run, builds if `dist/` is missing, and opens `http://127.0.0.1:5191/#wild`. The selection screen defaults to **逐鹿生存**; press **进入 20 人战场** to start, or switch to free exploration. Keep the window open; `Ctrl+C` stops it.

Or use the terminal:

```bash
npm install
npm run dev
# open http://127.0.0.1:5173/#wild
npm run build
npm run preview
```

`启动苍澜神域.cmd` opens the main lobby (5v5 and the 3D mode entry).

## Controls

| Action | Keyboard / mouse |
| :--- | :--- |
| Move / look | `WASD`, `Shift` sprint, mouse look, wheel zoom |
| Jump / glide / slam | `Space`; hold `Space` while falling to glide; release aim and left-click to slam from over 2.6 m |
| Melee | Hold left-click or `J` for a four-hit combo; the fourth hit launches humanoid targets |
| Bow | Right-click to aim, left-click to shoot |
| Lock / grapple | `Tab` lock-on; `E` pulls toward a locked target within 2.5–22 m, climbs terraces or dashes |
| Defense | `V` dodge, `Q` block, parry within 0.29 s of an incoming strike |
| Loot / heal | `F` loot, `C` heal |
| Skills | `X` opener, `X` again within 2.25 s after a hit to follow up, `R` ultimate when sword energy is full |
| Auto / partner / route | `O` auto/manual, `T` sparring partner, `G` switch route |
| Map / pause / sound | Hold `M` for the map; `P` or `Esc` to pause, re-pick or return to the lobby; the 3D pause menu includes the Sound panel |

## Heroes

| Hero | `X` opener | Press `X` again on hit | `R` ultimate |
| :--- | :--- | :--- | :--- |
| **Jianchen** | Seven flying swords | Step-sword dash and slash | Sword rain: three waves |
| **Yueying** | Shadow dash through enemies | Return shadow along the path | Mirror Moon: two crossing slashes |
| **Lingxiao** | Shockwave that restores armor | Cloud-piercing thrust launcher | Dragon Quake: launch nearby foes and gain armor |
| **Zhuguang** | Piercing fire arrow | Back-leap triple shot | Skyfall: three waves of fire rain |
| **Zhenyue** | Leaping hammer slam | Rock-splitting hammer, restores 30 armor | Mountain God: two seismic waves and armor |
| **Leisun** | Thunderbolt crossbow | Arc dash, chains up to three foes | Thunderstorm: three waves that drain stamina |

## Credits & License

Code is released under the **MIT License** — see [LICENSE](LICENSE). Models, animations, textures, HDR skies, fonts, music and sound sources are credited in [CREDITS.md](CREDITS.md); most are CC0 or SIL OFL. No commercial game assets are used.
