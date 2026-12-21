<div align="center">

**软趴趴小黑屋Ai资源网：[https://human.rlybtd.com/](https://human.rlybtd.com/)**

# 云巅逐鹿 · Tower Royale

**苍澜神域 3D 大逃杀 · 12 人云巅生存战**

你和 11 名本地 AI 各自为战：白圈收缩、紫色风暴逼近，拾取物资、争夺天赐宝匣、用四位英雄的连招与绝技活到最后。

![Three.js](https://img.shields.io/badge/Three.js-r187-black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF)
![WebGL2](https://img.shields.io/badge/WebGL-2.0-red)
![Battle Royale](https://img.shields.io/badge/battle%20royale-12%20players-orange)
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

> 一款在浏览器里实时运行的第三人称 3D 大逃杀：你与 11 名本地 AI 空降同一张峡谷地图，各自收集物资、躲避紫风暴、争夺天赐宝匣，最后一人获胜。
> 单机本地 AI，无需联网对战；同一份代码还保留《苍澜神域》的 5v5 模式，本 README 聚焦 3D 大逃杀「云巅逐鹿」。

## ✨ 核心玩法

- **12 人生存战** — 你和 11 名 AI 各自为战，活到最后；白圈标出下一安全区，紫色风暴持续扣血，红点提示附近或正在交战的对手；塔与山体能挡住箭矢。
- **物资与天赐宝匣** — 蓝色物资给护盾、金色给伤害加成、绿色给药品、紫色给剑气；击败对手回复生命。第一只天赐宝匣在开局 17 秒后降落，到金色标记旁等它落地，按 `F` 补满灵甲与剑气，并获得一瓶药和一级武器强化；附近对手也会来抢。
- **四位英雄** — 剑尘、月影、凌霄、逐光；每人有 `X` 绝技与 `R` 满气大招，风格分别是剑阵、突进斩、震岳控场与远程火雨。
- **立体战斗** — 四段连斩与挑飞、弓箭瞄准、`Tab` 锁敌、`E` 飞索近身/登台、`V` 闪避、`Q` 格挡与振刀、滑翔与坠击；地图上有 10 处风眼可借风转移。
- **可探索的 3D 世界** — 樱花峡谷、莲台、石塔、山体与月夜远景；自由探索时可挑战巨龙「烬霄」、六处灵兽营地、寻印与狩猎，选角可切换「星潮大典」「流霞仙境」「樱花秘境」三套光景。
- **自动操作与陪练** — 按 `O` 可在自动操作与亲自操控之间随时接管（保留位置、血量与冷却）；按 `T` 召唤陪练，按 `G` 切换寻印/狩猎/逐风路线。自动模式共用体力、冷却、碰撞与伤害规则，也可能输掉对局。
- **触屏与键鼠** — 桌面端使用键鼠；移动端建议横屏，左侧摇杆移动、右侧转向，点「弓」切远程、按「斩」攻击，左上角可暂停与查看操作。
- **画面与性能** — Three.js r187 + Vite 8 + meshoptimizer；GLB 角色与场景、UAL 动作库、PBR/HDR 天空、阴影、布料与技能特效；目标 1080p 60 FPS。RTX 3060 本机短测中，自动探索约 117 FPS、自动生存约 129 FPS（实际表现随设备与场景变化）。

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
</table>

## 🚀 快速开始

环境：**Node.js 20.19+ / 22.12+**，支持 **WebGL2** 的现代浏览器。首次加载会读取约 37 MB 的本地资源，请等待进度条走完。

### 方式一：双击启动器（推荐）

双击 **`启动3D云巅逐鹿.cmd`**：

- 首次运行会自动 `npm install`；`dist/` 缺失时会自动构建。
- 在 `http://127.0.0.1:5191/#wild` 打开 3D 选角页；选择「逐鹿生存」开始 12 人大逃杀，或「自由探索」逛地图。
- 请保持命令行窗口开启，按 `Ctrl+C` 停止。
- 想从主大厅进入（同时可玩 5v5）：双击 **`启动苍澜神域.cmd`**，打开 `http://127.0.0.1:5191/`。

### 方式二：开发模式

```bash
npm install
npm run dev
```

打开终端提示的地址，并在地址后加 `#wild`（例如 `http://127.0.0.1:5173/#wild`）。

生产构建：

```bash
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
| 绝技 / 大招 | `X` 绝技，剑气满后 `R` 专属大招 | 技能图标 |
| 操作交接 / 陪练 / 路线 | `O` 自动与手动切换，`T` 召唤陪练，`G` 切换路线 | 对应按钮 |
| 地图与暂停 | 按住 `M` 看地图；`P` 或 `Esc` 暂停、重选或返回大厅 | 左上角暂停 |

## 🗡️ 四位英雄

| 英雄 | `X` 绝技 | `R` 满气大招 |
| :--- | :--- | :--- |
| **剑尘** | 御剑诀：召出七剑 | 万剑归宗：身边 6.2 米内落下三轮剑雨 |
| **月影** | 瞬影斩：穿过敌阵 | 镜月千刃：沿最长 9 米突进路线交叉斩击两次 |
| **凌霄** | 震岳：震退敌人并回复灵甲 | 龙震九霄：落枪挑飞周围对手，命中获得 34 点灵甲 |
| **逐光** | 焚星矢：沿直线穿透敌阵 | 天火流星：最远 18 米处落下三波火雨 |

- **极限闪避**：迎着攻击按 `V` 成功触发完美闪避，会缩短绝技剩余冷却 2.5 秒，接下来 2.4 秒内第一击伤害增加 55%。
- **连招接口**：第四斩挑飞后轻按 `Space` 可接「落星」；极限闪避后靠近对手按左键/J 触发「回锋」。

## 📦 物资与生存规则

| 颜色 | 作用 |
| :--- | :--- |
| 蓝色 | 护盾 / 灵甲 |
| 金色 | 伤害加成 |
| 绿色 | 药品 / 恢复 |
| 紫色 | 剑气 |

- 击败对手会回复生命；塔与山体可作为掩体。
- 天赐宝匣：开局 17 秒后第一只开始降落；到金色标记旁等它落地，按 `F` 补满灵甲与剑气，获得一瓶药和一级武器强化。
- 生存模式与 5v5 战绩分开，不写入 5v5 排行与回放。
- 自动恢复：逐鹿生存中脱战 5 秒后每秒回复 4%，最多回到 70%；生命不足 36% 且可用药时会提示疗伤。

## 🧱 技术栈与结构

| 层 | 技术 |
| :--- | :--- |
| 渲染 | Three.js r187 · WebGL2 · GLSL · PBR / HDR / 阴影 / 布料 |
| 构建 | Vite 8 |
| 模型与动画 | GLB 资产 · meshoptimizer · UAL 动作库 |
| 游戏逻辑 | 独立 `src/wild`：角色控制、战斗、物资、缩圈、寻路、结算、AI |
| 运行环境 | Node.js 20.19+；纯静态前端，无后端、无联网对战 |

| 目录 | 职责 |
| :--- | :--- |
| `src/wild/` | 3D 模式 / 逐鹿生存：角色、连招、绝技、物资、风暴、AI、界面 |
| `src/game/`、`src/sim/` | 对局流程、战斗、AI、地图、视野等通用逻辑 |
| `src/render/` | 角色、场景、特效、天空、反射、布料与性能管线 |
| `src/ui/` | 大厅、选角、HUD、地图、结果与设置 |
| `src/data/`、`src/audio/` | 英雄 / 物品 / 规则数据与音频 |
| `public/assets/` | 模型、贴图、HDR、头像与字体 |
| `dist/` | 预构建产物，启动器直接预览 |
| `screenshot/` | README 截图 |
| `启动3D云巅逐鹿.cmd` | 直接进入 3D 选角页 |
| `启动苍澜神域.cmd` | 进入主大厅（5v5 与 3D 入口） |
| `CREDITS.md` | 素材来源与许可 |

## 📄 许可与素材

- 代码以 **MIT License** 开源，详见 [LICENSE](LICENSE)。
- 角色骨架、动作库、VRoid 示例模型、贴图与 HDR 天空等素材来源见 [CREDITS.md](CREDITS.md)；大部分为 CC0 或 SIL OFL，未使用商业游戏素材。
- 本仓库只包含运行游戏所需的关键文件：源码、`public/` 资源、预构建 `dist/`、启动器、README 与素材许可。

---

# English

**Tower Royale — Cloud Highlands Battle Royale**

A real-time, third-person 3D battle royale in the browser: you and 11 local AI drop into the same canyon, loot supplies, outrun the purple storm, fight for the Celestial Chest and be the last one standing. Four heroes, melee and bow combat, grappling, gliding, auto-play and sparring partners.

This is the 3D battle-royale mode of *Canglan Sanctuary*; the same codebase also keeps the original 5v5 mode. This README focuses on Tower Royale.

## Highlights

- **12-player survival** — you versus 11 local AI; a white ring marks the next safe zone, the purple storm drains health, red dots mark nearby or engaged enemies, and towers or mountains block arrows.
- **Loot and the Celestial Chest** — blue supplies give shields, gold gives damage, green gives medicine, purple gives sword energy; kills restore health. The first Celestial Chest descends 17 seconds after the match starts: wait by its gold marker, press `F` to refill armor and sword energy, gain a potion and a +1 weapon upgrade — and expect company.
- **Four heroes** — Jianchen, Yueying, Lingxiao and Zhuguang, each with an `X` skill and an `R` ultimate built around sword formations, dash cuts, shock control or ranged fire.
- **3D combat** — four-hit melee combos and launchers, bow aiming, `Tab` lock-on, `E` grapple/terrace climb, `V` dodge, `Q` block and parry, gliding and ground slams; ten wind eyes around the map.
- **Explorable world** — cherry-blossom canyon, lotus terraces, stone towers, mountains and a moonlit skyline; free exploration includes the dragon Jinxiao, six beast camps, seal hunting and route challenges, with three lighting sets.
- **Auto-play and sparring** — press `O` to hand over or retake control at any time (position, health and cooldowns are preserved); `T` summons a sparring partner and `G` switches routes. Auto-play shares the same stamina, cooldown, collision and damage rules — and can lose.
- **Touch and keyboard/mouse** — landscape touch controls with a left joystick, right-side look and skill buttons; desktop uses the keyboard and mouse.
- **Performance** — Three.js r187 + Vite 8 + meshoptimizer, GLB characters and world, UAL animations, PBR/HDR sky, shadows, cloth and skill VFX. Target 60 FPS at 1080p; on an RTX 3060 short local tests measured about 117 FPS for auto exploration and 129 FPS for auto survival (results vary by device and scene).

## Quick Start

Requires **Node.js 20.19+ / 22.12+** and a **WebGL2** browser.

Double-click **`启动3D云巅逐鹿.cmd`** — it installs dependencies on first run, builds if `dist/` is missing, and opens `http://127.0.0.1:5191/#wild`. Choose **逐鹿生存** for the battle royale or **自由探索** to explore. Keep the window open; `Ctrl+C` stops it.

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
| Skills | `X` skill, `R` ultimate when sword energy is full |
| Auto / partner / route | `O` auto/manual, `T` sparring partner, `G` switch route |
| Map / pause | Hold `M` for the map; `P` or `Esc` to pause, re-pick or return to the lobby |

## Heroes

| Hero | `X` Skill | `R` Ultimate |
| :--- | :--- | :--- |
| **Jianchen** | Seven flying swords | Sword rain: three waves within 6.2 m |
| **Yueying** | Shadow dash through enemies | Mirror Moon: two crossing slashes along a 9 m dash |
| **Lingxiao** | Shockwave that restores armor | Dragon Quake: launch nearby foes and gain 34 armor |
| **Zhuguang** | Piercing fire arrow | Skyfall: three waves of fire rain up to 18 m away |

## License & Credits

Code is released under the **MIT License** — see [LICENSE](LICENSE). Models, animations, textures, HDR skies and fonts are credited in [CREDITS.md](CREDITS.md); most are CC0 or SIL OFL. No commercial game assets are used.
