# v3.6.1 发布记录

双平台已发。发布时间 2026-12-03T16:53:29Z；正式 Tag 固定在 `fba0b8ee5203eec4a3336d96e259b375ef451c38`。v3.6.0 Tag 与六项资产未改变。[GitHub Release](https://github.com/T8mars/T8-penguin-canvas/releases/tag/v3.6.1)

- [平价小屋 Midjourney Niji 8](midjourney-niji8.md)：默认 8 与两份工作流。一次实网生成取得拼图和四张子图；额外链接 403，未重提。

Windows NSIS、blockmap、latest.yml 已完整回下载，核对 GitHub 资产摘要和安装包 SHA-512。正式 Windows 包验证了加密的 Niji 8 默认参数、显式 Niji 7、原任务 GET、前端资源、临时数据库备份/重开与关闭。

Apple Silicon 从同一 Tag 构建；DMG、ZIP、latest-mac.yml 已由 runner 和本机独立完整回下载并核对，Mac 为 ad-hoc 未公证预览。 [构建](https://github.com/T8mars/T8-penguin-canvas/actions/runs/47156103419)

| 资产 | 字节数 | SHA-256 |
| --- | ---: | --- |
| latest-mac.yml | 536 | 4c7081957b4177ab503a83ccae4db4a0d406e116673f7f120d05b80bb68561e3 |
| latest.yml | 362 | f4cac3dd3875c3d56922a125cff07d70a1f60bed96855aa0b4882d4756587bba |
| T8-PenguinCanvas-3.6.1-mac-arm64.dmg | 520000937 | 120ba332231aebae865ddd958fbbd816f8061349b7ff3c243799f67e7358d417 |
| T8-PenguinCanvas-3.6.1-mac-arm64.zip | 511739402 | df9f1929f7570a4798a0c9cec3db49ef3b5836709237b23a4ea9c40c92ca4de7 |
| T8-PenguinCanvas-Setup-3.6.1.exe | 1380223415 | 08eb91cda4b08e3a51bbc237d63a941d7cdf794de855fcab3ad4fe3cb6f22550 |
| T8-PenguinCanvas-Setup-3.6.1.exe.blockmap | 1439560 | 0cb2d676ef7b27cdabdbc82c1b6d738f89af7c89e9d534725da9ec90867028ff |

公开更新清单：latest.yml 3.6.1、latest-mac.yml 3.6.1。完整安装升级、用户现场与 F8–F10 经授权后补，未记验收；严格进度仍为 27/32。
