# v3.6.3 发布记录

双平台已发。发布时间 2026-12-06T20:01:39Z；正式 Tag 固定在 `cd06fbf9291126888218794ca80396edec3e2fbb`。v3.6.2 Tag 与六项资产未改变。[GitHub Release](https://github.com/T8mars/T8-penguin-canvas/releases/tag/v3.6.3)

- [平价小屋 RelayVSR 和 BEN](relayvsr-ben3.md)：视频节点 2× 超分，图像节点透明 PNG 去背；两份可导入工作流。

Windows NSIS、blockmap、latest.yml 已完整回下载，核对 GitHub 资产摘要和安装包 SHA-512。正式 Windows 包验证了加密模型请求字段、同任务 GET、前端资源、临时数据库备份/重开与关闭。

Apple Silicon 从同一 Tag 构建；DMG、ZIP、latest-mac.yml 已由 runner 和本机独立完整回下载并核对，Mac 为 ad-hoc 未公证预览。 [构建](https://github.com/T8mars/T8-penguin-canvas/actions/runs/47695519033)

| 资产 | 字节数 | SHA-256 |
| --- | ---: | --- |
| latest-mac.yml | 536 | 74cd3562445d947391972be1a8b47e8e117fb9e022ff12be6ea531095a493115 |
| latest.yml | 362 | 57a6c37ef36cf7cda6ccbef849f17127cfbd3bc497cf95fd11bc969d82de1c61 |
| T8-PenguinCanvas-3.6.3-mac-arm64.dmg | 520026828 | aaa8c393d5718ff09e253b47c2f95c56809bfab7105445001a0fdbe44aaa036c |
| T8-PenguinCanvas-3.6.3-mac-arm64.zip | 511783504 | fe9f8164eb4679b02b95818f7eae75e5b2ef71069d7511e472f422dbf9c548a9 |
| T8-PenguinCanvas-Setup-3.6.3.exe | 1380265159 | af6b2261b7288d9f26bc7e6e15ca4d0c2064ad2fc0404bfdf8005c35d0b5e146 |
| T8-PenguinCanvas-Setup-3.6.3.exe.blockmap | 1439774 | 3cc0aa27acad80df4175a2d0f2641327a1ef65b4229aad622071c70bc26f9017 |

公开更新清单：latest.yml 3.6.3、latest-mac.yml 3.6.3。完整安装升级、用户现场与 F8–F10 经授权后补，未记验收；严格进度仍为 27/32。
