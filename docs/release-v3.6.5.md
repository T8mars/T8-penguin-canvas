# v3.6.5 发布记录

双平台已发。发布时间 2026-12-08T22:00:51Z；Tag 固定在 `ca880111897cc6872775efd41843189ba5ef4c17`。v3.6.4 的 Tag 和已发布资产未改变。[GitHub Release](https://github.com/T8mars/T8-penguin-canvas/releases/tag/v3.6.5)

- [HappyWan](happywan.md)：12 款视频模型，18 份可导入工作流；3 条实网完整解码、5 条隔离画布链通过。
- [Issue #34](github-issues-20261207.md)：明确提示画布版本不兼容并提供官方升级入口，保留数据库防降级保护。

Windows 安装包、差分文件与更新清单均完整回下载，逐字节核对 SHA-256 和安装包 SHA-512。打包程序已验证 HappyWan 加密合同、原任务 GET、更新提示和临时数据库备份、重开及关闭。

Apple Silicon DMG、ZIP 和更新清单从同一 Tag 构建，runner 与本机均完整回下载核对；仍为未公证预览。 [构建记录](https://github.com/T8mars/T8-penguin-canvas/actions/runs/48171659379)

| 资产 | 字节数 | SHA-256 |
| --- | ---: | --- |
| latest-mac.yml | 536 | a486c8c9df9a70412207e712175c6eb39b99069da1a830bf9fa615c2790a87ce |
| latest.yml | 362 | 17f34a411e228dbd203b8805b031d021cbb3b905f92cb5ffc3e060357ff18af3 |
| T8-PenguinCanvas-3.6.5-mac-arm64.dmg | 520151086 | 754d049ad92ba0b423f45ced759ea6613ebb0c093861e38a12101fe476d8c207 |
| T8-PenguinCanvas-3.6.5-mac-arm64.zip | 511806887 | 97cd1fd99e5885414029ca2a8356004579d43675deeba7d10a2bf0b4dbc7131c |
| T8-PenguinCanvas-Setup-3.6.5.exe | 1380054875 | 2e3dffe4aa236e47fc96c487a539db1e2418bd19e148392123476f50806a43cc |
| T8-PenguinCanvas-Setup-3.6.5.exe.blockmap | 1439767 | 9433c82487b7d2d21b1dcb6642df9465d3e8a13192544324865944632f1d7b98 |

公开更新清单：latest.yml 3.6.5、latest-mac.yml 3.6.5。用户现场、安装升级与 F8–F10 按授权后补，未计通过。严格进度 27/32。
