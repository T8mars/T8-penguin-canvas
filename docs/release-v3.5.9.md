# v3.5.9 发布记录

双平台已发。实际发布时间 2026-11-29T07:32:43Z；固定正式源码与 Tag 为 `488f6ea4a399bcb459d0fa8a24232e0a86024142`。v3.5.8 Tag 与六项资产未改变。[GitHub Release](https://github.com/T8mars/T8-penguin-canvas/releases/tag/v3.5.9)

- [Moss Image JC](moss-image.md)：旧分类追加文生图模型，2K 实网出图，[可导入工作流](workflows/moss-image-jc-t2i.json)。
- [MiniMax H3 Lowprice](h3-comfy-20261129.md)：新增 Fisher Turbo 1MP、TD 768P 参考、JY 武戏 1440P，三条实网出片与工作流验证通过。

Windows NSIS、blockmap、latest.yml 全字节回下载，核对 GitHub 资产摘要与安装包 SHA-512；正式包加密模型、原任务 GET、前端资源及临时库备份、重开、关闭通过。

Apple Silicon 由同一 Tag 构建；DMG、ZIP、latest-mac.yml 全字节回下载和 ZIP SHA-512 核对通过。Mac 为 ad-hoc 未公证预览。[构建](https://github.com/T8mars/T8-penguin-canvas/actions/runs/46238959035)

| 资产 | 字节数 | SHA-256 |
| --- | ---: | --- |
| latest-mac.yml | 536 | 20e685b5fa65e5d193851c2ac1983767f27c41ef9837433d7df1debd1bfc7b37 |
| latest.yml | 362 | c4767f78e28ae11bc8f8c2c4cbc51c797183829ac053a60cfb2ecffed4295d7e |
| T8-PenguinCanvas-3.5.9-mac-arm64.dmg | 519932196 | 7c127c4284ee2c364385a115896188b4a8eeb174b0de37b1cf75b0d5eb96a594 |
| T8-PenguinCanvas-3.5.9-mac-arm64.zip | 511704224 | 74bb703c7f875d4086a3972e1e13f55d7d388e8347babb464c1807ad2f3be935 |
| T8-PenguinCanvas-Setup-3.5.9.exe | 1380189398 | 9c4e6767469001d4f507674eb619fe154c834bbd3dc65edcb9f438194e5fef03 |
| T8-PenguinCanvas-Setup-3.5.9.exe.blockmap | 1440117 | fe9cfe4776b2e32f023e9fcf4a45f024cb2dc0218711cc1e58ca95b8b18b420f |

公开更新清单返回 v3.5.9。用户现场、完整安装升级及 F8–F10 证据后补；严格进度仍为 27/32。私有记录位于 `local-private/release-v3.5.9/`。
