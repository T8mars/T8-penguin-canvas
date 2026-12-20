# v3.7.2 · Seedance 2.6 Flash 特价版与 Lyria 4

- 视频节点的 Seedance 2.6 菜单新增 `seedance-2.6-flash-lowprice`，与原特价版并列。独立 SD2.6 节点不变。
- 音频节点的 Lyria 菜单新增 `zhenzhen/lyria-4`。原工作流仍使用 Flow Music，不会自动切换。
- [参数、5 份可导入工作流与验证范围](flash-lyria4.md)。两款模型各实测一次文字生成，产物完整解码；参考素材路径通过离线验证。
- Windows x64 提供 NSIS 安装与自动更新；Apple Silicon 仅为 ad-hoc 签名、未经公证的技术预览。用户现场安装、跨设备和 F8–F10 证据后补。

## 发布与验证

- [GitHub Release](https://github.com/T8mars/T8-penguin-canvas/releases/tag/v3.7.2)；源码 [Tag v3.7.2](https://github.com/T8mars/T8-penguin-canvas/commit/60f31e1b46c890fb95610e87331bada3cf35cf0c)。v3.7.1 的 Tag 与原有六项资产未变。
- 217 项定向测试、12 项 Electron 原生测试和 23 项更新器测试通过。Windows x64 NSIS 正式构建一次；解包应用的加密后端、86 节点、Flash 特价版与 Lyria 4 的请求和恢复路径、临时库备份重开、随机端口与关闭存储已检查。
- Windows 安装包、blockmap、latest.yml 已完整回下载并对照构建摘要，使用 3.7.1 打包配置和 electron-updater 的 GitHubProvider 只读查询公开更新源，解析到 3.7.2，安装包地址、字节数和 SHA-512 一致。未在用户设备上执行覆盖安装。
- Apple Silicon 预览已发布；DMG、ZIP 与 latest-mac.yml 已回下载核验。仅 ad-hoc 签名，未经公证。[构建记录](https://github.com/T8mars/T8-penguin-canvas/actions/runs/50690109168)

发布时间（UTC）：2026-12-20T22:42:10Z

| 文件 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `latest-mac.yml` | 536 | `bf7d70849ca176a7d03f35924d6b7e23d716a7d0a0670873eee266da53b36b8c` |
| `latest.yml` | 362 | `851817c0e975b5e3cb60e6e784e139394f6c259b051da7840c6de82b45f6a0a0` |
| `T8-PenguinCanvas-3.7.2-mac-arm64.dmg` | 520278758 | `68a0881ae41542acf1dc60a8bd4722155c7eaad8801d5dadea26e659a2ee9287` |
| `T8-PenguinCanvas-3.7.2-mac-arm64.zip` | 511965460 | `88adcd44bbc06129af477a8c3a638f4c3bb0d3a5abad96504b7b39111c757484` |
| `T8-PenguinCanvas-Setup-3.7.2.exe` | 1383152209 | `160e314be62857a605207fec1c0b6bdcfa0fef01a30209d5c39f6e8196bb89b6` |
| `T8-PenguinCanvas-Setup-3.7.2.exe.blockmap` | 1441911 | `3ba6f921b1de8c818738b6c197ad3fd8df7d628b10ebfa6b07189beaa3d776ab` |
