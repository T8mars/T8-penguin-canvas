# 平价小屋 · 人像、顶级图像放大和 Seedance 2.6 特价版

纳入 [v3.7.1](release-v3.7.1.md)。按 [API 文档](https://api.seedance.nz/docs/llms.txt) 与 [ComfyUI_Seedance 参考实现](https://github.com/T8mars/ComfyUI_Seedance/tree/21273fcef7615105aa57589af3b30083edf1d736) 核对。F 盘检出版本较早，只读核对了其上游代码。

| 入口、模型 | 可导入工作流 | 操作 |
| --- | --- | --- |
| 图像 → Moss Image → `comfyui-moss-portrait` | [文生人像](workflows/comfyui-moss-portrait.json) | 仅文字，1–4000 字符，8 种比例，默认 3:4。返回一张 PNG。不改变 Moss 和 JC 的默认设置。 |
| 图像 → 顶级图像放大 → `comfyui-wonder-3.5` | [单图放大](workflows/comfyui-wonder-3.5.json) | 上传一张无透明通道的静态 PNG/JPEG/WebP，无需提示词。2K 默认，4K 可选，输出长边分别为 2048、4096 像素。 |
| 视频 → Seedance 2.6 → `seedance-2.6-lowprice` | [纯文本](workflows/seedance-2.6-lowprice-text.json)、[带参考图](workflows/seedance-2.6-lowprice-reference.json) | 4–30 秒，720p 或 1080p，6 种固定比例，提示词 1–15000 字符。参考素材可选，不是首尾帧。独立 SD2.6 节点保留原九款。 |

Wonder 上传前检查 20 MiB、3200 万像素、每边 64–8192 像素、长短边比 ≤10:1。特价视频支持最多 30 图、10 视频、10 音频；每段音视频 2–30 秒，视频和音频各自累计 ≤30 秒。分别提交 `images`、`metadata.video_url`、`metadata.audio_urls` 数组；不发送标准版的续写、编辑、种子或尾帧参数。

## 验证范围

- 真实渠道各提交一次。Moss 3:4 下载并解码 PNG 1872×2520；Wonder 2K 上传一张 RGB 图片并解码 PNG 2048×1364。
- 特价版仅实测 4 秒、720p、16:9 纯文本任务。提交及查询 HTTP 200，状态仍为 running，未确认出片。只查询原任务，不重交。
- 130 项相关测试通过，含工作流导入、节点连线、历史模型、媒体限制、恢复 GET 和参数过滤。类型、双语与能力同步检查通过。
- 首轮临时库 Electron 画布四条工作流均通过，外部生成和下载用受控响应；非安装版或实网联调。追加的控件切换场景被资源预检拒绝（CPU 53%），未自动重试。4K 放大及多模态视频没有额外付费提交。
- 可用 `node scripts/generate-portrait-wonder-lowprice-workflows.cjs` 重建上表工作流。示例不含凭据、任务号或结果链接；带上传节点的示例需自行选择本地素材。
