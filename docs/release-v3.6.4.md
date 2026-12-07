# v3.6.4 发布记录

双平台已发。发布时间 2026-12-07T07:19:32Z；正式 Tag 固定在 `f7b2929a48ed9933805124c07760ce50b29a46b2`。v3.6.3 Tag 与六项资产未改变。[GitHub Release](https://github.com/T8mars/T8-penguin-canvas/releases/tag/v3.6.4)

- [图像模型核对与修复](image-model-contract-audit-20261207.md)：恢复 Dola Seedream 多参考图入口，校准参考图及 GPT Image 2.6 低价版 SVG。

Windows NSIS、blockmap、latest.yml 已完整回下载，核对 GitHub 资产摘要和安装包 SHA-512。正式 Windows 包验证了 Dola Seedream 路由和 GPT Image 2.6 低价 SVG 请求、同任务 GET、前端资源以及临时数据库备份、重开与关闭。

Apple Silicon 从同一 Tag 构建；DMG、ZIP、latest-mac.yml 已由 runner 和本机独立完整回下载并核对，Mac 为 ad-hoc 未公证预览。 [构建](https://github.com/T8mars/T8-penguin-canvas/actions/runs/47770927860)

| 资产 | 字节数 | SHA-256 |
| --- | ---: | --- |
| latest-mac.yml | 536 | b8e02725ab774e503b58cd65ba73fd4e6157a337b2c5968a7231812aaf30c3e9 |
| latest.yml | 362 | d500b6a44acf3c883d8e3c2acb2a6a68aa96908a47106b0571dcecbaf0baa167 |
| T8-PenguinCanvas-3.6.4-mac-arm64.dmg | 520011681 | 0cd65f83385a339de5d4c016a44095c075b94d83434726daf85773c1a20c420b |
| T8-PenguinCanvas-3.6.4-mac-arm64.zip | 511783976 | bc4e147c8aa02f587fd990d64bd9c761abab851ed4f3bba8e3328855f53ba664 |
| T8-PenguinCanvas-Setup-3.6.4.exe | 1380265630 | 49c32c8efcb54998a83658fcd7cadc5683ebdce89576174d3ec69dc2c182fc8d |
| T8-PenguinCanvas-Setup-3.6.4.exe.blockmap | 1439836 | 9cd8ac392314e49ba4e4cd65d349ef05bc96646d6fdda87b339c02efb926b1a9 |

公开更新清单：latest.yml 3.6.4、latest-mac.yml 3.6.4。完整安装升级、用户现场与 F8–F10 经授权后补，未记验收；严格进度仍为 27/32。
