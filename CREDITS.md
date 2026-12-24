# 素材与许可

| 内容 | 来源 | 许可 |
| --- | --- | --- |
| 人体骨架与基础网格、动作库（UAL1/UAL2）、狼的骨架与动作 | Quaternius（quaternius.com），文件取自 github.com/Dallolz/moorfall-assets 仓库 | CC0 1.0 |
| 英雄头部与发型（VRoid CC0 模型：HairSample_Male、HairSample_Female、Victoria_Rubin、Vita、Darkness_Shibu） | opengameart.org/content/vroid-studio-cc0-models、github.com/madjin/vrm-samples | CC0 1.0 |
| 部分发型（VRoid 官方示例 Shino、Sakurada Fumiriya） | pixiv VRoid（vroid.pixiv.help 的示例模型使用条款），文件取自 github.com/madjin/vrm-samples | 官方示例条款：允许商用、修改与再分发 |
| 题字字体 马善政楷书（Ma Shan Zheng） | github.com/googlefonts/mashanzheng | SIL OFL 1.1 |
| 界面字体 站酷小薇（ZCOOL XiaoWei，子集化并修正「回」字轮廓方向） | github.com/googlefonts/xiaowei | SIL OFL 1.1 |
| 地表 / 石材 / 木材 / 金属 PBR 贴图、岩石与灌木模型、HDR 天空 | Poly Haven（polyhaven.com） | CC0 1.0 |
| three.js、meshoptimizer、Vite、glTF-Transform | 各自的开源项目 | MIT |

PBR 贴图（Poly Haven 名称）：leafy_grass, forrest_ground_01, ganges_river_pebbles, mossy_rock, mossy_brick_floor, marble_01, clay_roof_tiles_02, fine_grained_wood, medieval_blocks_03, japanese_sycamore, metal_plate, large_sandstone_blocks_01
模型：rock_moss_set_01/02, namaqualand_boulder_02, fern_02, shrub_02, tree_stump_01
HDR：kloofendal_48d_partly_cloudy_puresky, belfast_sunset_puresky, kloppenheim_02_puresky, qwantani_night_puresky

大厅的苍龙绘卷与选将云台的月夜远景由 Codex 内置图像生成工具创作，见 [原图与提示词](docs/gallery-art.md)。角色头像由本项目的 3D 模型渲染并保存为 WebP。

英雄、武器、小兵、野怪、建筑、界面和特效由本项目设计与制作。语音播报采用浏览器提供的中文语音。

## 声音与配乐

《灯下庭》《穿云关》《鹤归》《暮江》由项目编曲、混音。弦乐、铜管和打击乐采样来自 [VS Chamber Orchestra 2 Community Edition](https://github.com/sgossner/VSCO-2-CE)，录音为 Sam Gossner、Simon Dalzell，剪辑为 Elan Hickler / Soundemote，采用 [CC0 1.0](https://github.com/sgossner/VSCO-2-CE/blob/master/LICENSE)。

战斗拟音由以下 Freesound 录音与上述打击乐、弦乐采样分层剪辑而成。以下十条录音均采用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。

- 剑刃相击与摩擦来自 [clgood](https://freesound.org/people/clgood/sounds/473557/)、[ihitokage](https://freesound.org/people/ihitokage/sounds/397168/)、[xkeril](https://freesound.org/people/xkeril/sounds/815764/)、[Christopherderp · Sword Clash 3](https://freesound.org/people/Christopherderp/sounds/342390/)、[Christopherderp · Swords Clash](https://freesound.org/people/Christopherderp/sounds/364531/) 和 [FunWithSound](https://freesound.org/people/FunWithSound/sounds/361482/)。
- 挥杖与衣料运动来自 [Nightflame](https://freesound.org/people/Nightflame/sounds/422508/) 和 [CHallSmith](https://freesound.org/people/CHallSmith/sounds/870604/)。
- 受击层使用 [Kinoton · Face Punch, Body Impact, 4x](https://freesound.org/people/Kinoton/sounds/503277/) 与 [newagesoup · PUNCH-BOXING-04](https://freesound.org/people/newagesoup/sounds/348241/)。经裁切、分频和瞬态处理生成的各类冲击见 [impact.py](tools/audio/impact.py)。

英雄台词由项目创作，发力、出招及受击声使用项目所配置的火山引擎豆包语音合成 3.0 离线制作。使用十种[预设音色](https://docs.volcengine.com/docs/doubao-voice/voice-list-3-0-1?lang=zh)和[表演标签](https://docs.volcengine.com/docs/doubao-voice/audio-emotion-tag-inline-best-practices?lang=zh)，未采用真人仿声。台词与音色见 [warcry.py](tools/audio/warcry.py)，剪辑与响度校正见 [cut_warcry.py](tools/audio/cut_warcry.py)。英雄语音与上面的 CC0 拟音来源分开。

[分段索引](tools/audio/takes.json) 记录每个原始片段的来源、许可及起点。[打击音色脚本](tools/audio/foundry.py) 使用项目内的 `takes.flac`，运行游戏时只读取已经混合好的 Ogg 文件。
