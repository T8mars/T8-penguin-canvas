# v3.7.3 · 短剧、超分、语音与文本向量

贞贞的平价AI小屋新增 20 个模型，附 22 份可导入的画布工作流。

- **视频**：Minimax H3 Lowprice 新增土豆短剧，支持 3–15 秒视频及图片、音频参考。Video Upscaler 新增阿里云超分，可放大两倍，最高 4K。
- **图像**：Moss Image 新增 Krea2 文生图，可选择 1K、2K 或 4K。
- **音频**：新增 Inworld 与 Voxtral，支持语音合成、转写和时间戳。
- **LLM**：新增 10 款文本向量模型，支持批量输入、导出 JSON 和比较相似度。结构化决策新增 SubQ Snap 1.3，支持单选、是非和评分，不改变原有默认模型。

[模型参数、工作流与实测范围](dec24-media.md) · [GitHub Release](https://github.com/T8mars/T8-penguin-canvas/releases/tag/v3.7.3)

Windows x64 支持安装包和自动更新。Apple Silicon 版为 ad-hoc 签名、未经公证的技术预览，首次安装请手动下载 DMG，以发布页实际资产为准。

## 验证范围

20 个模型各完成一次真实请求，六个异步结果均已完整解码。隔离画布仅验证短剧与 Krea2；其余界面、用户现场安装升级和 F8–F10 证据后补。严格进度维持 27/32。

## 发布与验证

- [GitHub Release](https://github.com/T8mars/T8-penguin-canvas/releases/tag/v3.7.3)；源码 [Tag v3.7.3](https://github.com/T8mars/T8-penguin-canvas/commit/b99668ee3fc1165a48b5becc9d56a57a89c8eafb)。v3.7.2 的 Tag 与原有六项资产未变。
- 230 项定向测试、27 项 Electron 原生测试和 23 项更新器测试通过。Windows x64 NSIS 正式构建一次；解包应用的加密后端、86 节点、20 款新增模型的前端和后端目录、10 款向量模型的请求格式、临时库备份重开、本地 HTTP 服务和关闭存储已检查。使用端口 0 的首次探测出现实例注册警告，指定空闲本地端口后，复核实例登记和退出清理均通过。
- Windows 安装包、blockmap、latest.yml 已完整回下载并对照构建摘要，使用 3.7.2 打包配置和 electron-updater 的 GitHubProvider 只读查询公开更新源，解析到 3.7.3，安装包地址、字节数和 SHA-512 一致。未在用户设备上执行覆盖安装。
- Apple Silicon 预览已发布；DMG、ZIP 与 latest-mac.yml 已回下载核验。仅 ad-hoc 签名，未经公证。[构建记录](https://github.com/T8mars/T8-penguin-canvas/actions/runs/51428783906)

发布时间（UTC）：2026-12-23T20:17:13Z

| 文件 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `latest-mac.yml` | 536 | `3c84e90a9734eefdb9f50ee9eb3c11856c43f1fde8b06812a65304d992611cd9` |
| `latest.yml` | 362 | `fed160ac3adb48d4cba4d6f41cc2cd842325ccf87af2d752872be01a1fe20f08` |
| `T8-PenguinCanvas-3.7.3-mac-arm64.dmg` | 520300243 | `2b685e5f0b40dc55a786f4b1f4d1f409eafa53dd5f16ac596047061a471bbcf4` |
| `T8-PenguinCanvas-3.7.3-mac-arm64.zip` | 512003555 | `f1b7cde2ed143f0684b6877f56b020af8a0c3d83c9383ef2056dc65c3d32d552` |
| `T8-PenguinCanvas-Setup-3.7.3.exe` | 1383189699 | `db639fbe48e0c0e715e163d2bda2454f2463dd602e0819f17e9f5fd5107d71ee` |
| `T8-PenguinCanvas-Setup-3.7.3.exe.blockmap` | 1441687 | `ee97d1c32c63957ae0e032c5fb046b98dcd3f986cde740918cd1fa2b37c1307f` |
