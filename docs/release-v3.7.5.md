# v3.7.5 · 自动更新断点续传、Qwen 系列与视频工具

## 更新下载

从本版开始，下载中断后再次检查更新并点击下载，若仍是同一版本、同一安装包且服务器支持分段下载，可接着上次的进度下载。安装前会核对完整文件。目标已变、分段不可用或校验失败时，不会把旧数据拼入新包。

如果旧版一直重复下载，请在本页下载 T8-PenguinCanvas-Setup-3.7.5.exe，保存画布、退出旧版后手动安装。旧版下载器不会因本次发布自动获得续传能力。

## 平价小屋

- **图像**：Qwen Image 3.5 文生图、图生图（1–10 张参考图）；香蕉3标准版和低价版可勾选透明 PNG。MJ Imagine 新增 V9，使用 Fast 模式。
- **音频**：Qwen-TTS 下新增 Qwen Audio 4 语音合成与识别，可输出音频或将识别文本接入下游。
- **视频**：视频创作和 SD2.6 都可选折扣版文生、图生视频。新增 Astra 插帧、Smart Erase 和 Magi 2.5。
- **小屋 ComfyUI 应用**：从 19 个增至 27 个，增加 MJ 2.5D、YuE2、剧本还原、EverWorld Omni、H3 Dasiwa Avatar / V6、Singularity V3、H3 视频编辑。MJ 2.5D 与 MJ V9 是不同入口。

[模型用法与可导入工作流](jan01-house-models.md) · [MJ 2.5D 与 YuE2](nz-comfy-apps.md) · [香蕉3透明背景](banana3-budget-h3-fast.md)

**验证范围**：1 月新增型号中 14 个取得实网结果。MJ V9、Magi 2.5 与香蕉3透明开关仅做离线验证。此前 H3 人物替换及续写带视频时的预检 400 尚未确认解决，请勿反复提交。

Windows x64 支持安装包和自动更新。Apple Silicon 版为 ad-hoc 签名、未经 Apple 公证的技术预览，首次安装请手动下载 DMG，以发布页实际资产为准。

用户现场升级与 F8–F10 外部证据后补，严格进度仍为 27/32。

## 发布与验证

- 2027-01-01 16:55（北京时间），[v3.7.5](https://github.com/T8mars/T8-penguin-canvas/releases/tag/v3.7.5) 成为 GitHub Latest。Windows 与 [Mac 构建](https://github.com/T8mars/T8-penguin-canvas/actions/runs/53115955135) 使用同一[源码提交](https://github.com/T8mars/T8-penguin-canvas/commit/74b97913cc31e9b57ee80af58ed512221f6c7070)。v3.7.4 的标签和资产摘要未变。
- 65 项打包及更新回归、21 项模型与工作流测试通过。Windows 成品隔离验证覆盖续传模块、27 个小屋应用、临时库备份重开、实例登记移除、首页响应和存储关闭，未调用外部生成接口。
- 两个平台各三项资产均完整回下载并核对大小、SHA-256，更新清单中的 Windows 安装包与 Mac ZIP 均核对 SHA-512。用 3.7.4 打包配置和 electron-updater 的 GitHubProvider 只读查询，已识别 3.7.5，未在用户设备上覆盖安装。

| 文件 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `T8-PenguinCanvas-3.7.5-mac-arm64.dmg` | 520266210 | `872103499dc30982d2d7b67e57d569015842146e72e3ac9a9c0cf257289290d1` |
| `T8-PenguinCanvas-3.7.5-mac-arm64.zip` | 512081212 | `a47cb4b396cebdd6f76714a29adeb82f12e96fa2c1dfe074a1d1e81b79beb1c0` |
| `T8-PenguinCanvas-Setup-3.7.5.exe` | 1383264105 | `185dcdb315c35992e5429e457217563aa168025b6bcfeccd04c219de1159caf0` |
| `T8-PenguinCanvas-Setup-3.7.5.exe.blockmap` | 1442276 | `a9dfedd97d60234e2d9337b7c57b5357721884b0086b56f6b9812fcab949936d` |
| `latest-mac.yml` | 536 | `fe41c27581655a727025f8b732e4bed0922b4923a880c27ee0ec3a8e4fe4d455` |
| `latest.yml` | 362 | `bc19ddc2ba547328d3cef0c64c1104e28ad98b4194e1e61853eb6cc262bfdb0b` |
