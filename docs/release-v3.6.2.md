# v3.6.2 发布记录

双平台已发。发布时间 2026-12-06T15:48:36Z；正式 Tag 固定在 `3c84b9ff4f5ab1af22c035d4d127ded4302bbd4e`。v3.6.1 Tag 与六项资产未改变。[GitHub Release](https://github.com/T8mars/T8-penguin-canvas/releases/tag/v3.6.2)

- [平价小屋 14 模型](dec06-media.md)：实网 13 份媒体完成解码、1 份同步转写；包含 14 份可导入工作流。

Windows NSIS、blockmap、latest.yml 已完整回下载，核对 GitHub 资产摘要和安装包 SHA-512。正式 Windows 包验证了加密模型请求字段、同任务 GET、前端资源、临时数据库备份/重开与关闭。

Apple Silicon 从同一 Tag 构建；DMG、ZIP、latest-mac.yml 已由 runner 和本机独立完整回下载并核对，Mac 为 ad-hoc 未公证预览。 [构建](https://github.com/T8mars/T8-penguin-canvas/actions/runs/47669252787)

| 资产 | 字节数 | SHA-256 |
| --- | ---: | --- |
| latest-mac.yml | 536 | 011340c897ed78384ce14876aca3b18e959f6e73eeee4a8d995d668a9d1c2ebb |
| latest.yml | 362 | 19233026add67878ffba639d05715dd2c2989d24194be0209c1b8cc218a41450 |
| T8-PenguinCanvas-3.6.2-mac-arm64.dmg | 519980139 | 838a8b09120bd5e8bbe313403003a5b683087bc99b74e26cb4868e56b868a5f3 |
| T8-PenguinCanvas-3.6.2-mac-arm64.zip | 511773245 | 0cd7e2989f40cb063567b235d5a73b7215bb962e19784c89ace3ccdb40debaa8 |
| T8-PenguinCanvas-Setup-3.6.2.exe | 1380255088 | 722db97ae14e9c563822f6afe6f418281c394be173a8051150a6ffefaa232d81 |
| T8-PenguinCanvas-Setup-3.6.2.exe.blockmap | 1439238 | 48348b1eb1040d8e8a921fa645265e514b780152427dd21a72556f6339f24ba2 |

公开更新清单：latest.yml 3.6.2、latest-mac.yml 3.6.2。完整安装升级、用户现场与 F8–F10 经授权后补，未记验收；严格进度仍为 27/32。
