# v3.7.4 · 小屋 ComfyUI 应用、可灵多图参考与 Seedance 2.6 Global Flash

- **小屋 ComfyUI 应用**：新增独立节点，按图像创作、语音合成、H3 视频、动作与换角、视频生成与处理分为五类，共 19 个应用。可调整同类素材顺序。角色卡保留 3 张图，动漫转真人保留 7 张图。
- **Kling 4.5 Preview**：图生视频可切换到多图参考，按顺序使用 1–9 张图片。旧工作流默认仍按首尾帧处理。480p 样片转 1080p 正片时只需原样片任务 ID，沿用原参考图。
- **Seedance 2.6 Global Flash**：视频创作和独立 SD2.6 节点均可使用文生、图生和多模态三个型号。
- **生成历史**：补齐 39 个图像参数的中英文名称。

**已知问题**：H3 人物替换（`comfyui-h3-person-swap`）及 H3 视频续写（`comfyui-h3-continue`）带视频输入时，可能在生成前的预检阶段返回 HTTP 400，渠道排查中。请勿反复提交。续写不带视频的模式已实测出片。另一款 H3 角色替换（`comfyui-h3-character-swap`）已实测出片。

[参数、验证范围与 28 份工作流](nz-comfy-apps.md)

Windows x64 支持安装包和自动更新。Apple Silicon 版为 ad-hoc 签名、未经 Apple 公证的技术预览，首次安装请手动下载 DMG，以发布页实际资产为准。

## 验证范围

24 个型号中 23 个已获真实结果并完整解码。305 项回归测试（含 51 项打包及更新相关测试）和 39 项 Electron 运行时验证通过。完整画布、用户设备升级和 F8–F10 证据后补，严格进度 27/32。

## 发布与验证

- 北京时间 2026-12-27 01:32，[GitHub Latest](https://github.com/T8mars/T8-penguin-canvas/releases/tag/v3.7.4) 已发布，标签固定在 [原始构建提交](https://github.com/T8mars/T8-penguin-canvas/commit/98cddac609e858fe8732fa8a507acf766aad5562)。上版 v3.7.3 标签与资产摘要未变。
- 正式包的隔离探针验证 19 个小屋应用、3 个 Global Flash 型号、Kling 九图参考、实例注册与移除、存储关闭。未发外部生成请求。
- Windows x64 安装包、blockmap、latest.yml 已完整回下载核验。通过 3.7.3 打包配置和 electron-updater 的 GitHubProvider 只读查询公开更新源，解析到 3.7.4，安装包地址、大小和 SHA-512 匹配。未在用户设备覆盖安装。
- Windows 发布时 [Apple Silicon 任务](https://github.com/T8mars/T8-penguin-canvas/actions/runs/51983198825) 已提交，等待 GitHub 分配构建机，未确认额度不足。以发布页实际资产为准。

| 文件 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `latest.yml` | 362 | `519238e7aa887e88bea9de64d18ba9e65246eafabdfb9c73eb10ccbcf7edd625` |
| `T8-PenguinCanvas-Setup-3.7.4.exe` | 1383226674 | `313961976d4a210af75055da71b032ab6b7455bf10aca85210ca1cc664fb8180` |
| `T8-PenguinCanvas-Setup-3.7.4.exe.blockmap` | 1441955 | `bcbdd26165bffb96018fbfb4c7aedd2991a11e48dd9de2ce5e55c3289e510a58` |
