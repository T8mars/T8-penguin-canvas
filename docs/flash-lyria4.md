# 平价小屋：Seedance 2.6 Flash 特价版与 Lyria 4

2026-12-21 · [v3.7.2](release-v3.7.2.md) 开发验证通过。新增选项，不修改已有工作流的选择。

## 入口和参数

- 视频 → 贞贞的平价AI小屋 → Seedance 2.6：在普通特价版旁选 `seedance-2.6-flash-lowprice`。独立 SD2.6 节点的九个原模型不变。支持纯文字或参考素材，最多 10 图、5 视频、5 音频。图像作为参考，不是首尾帧。提示词最多 15000 字符，4–30 整秒，720p 或 1080p，六种固定比例。使用 `images`、`metadata.video_url`、`metadata.audio_urls`，不沿用普通特价版的参考时长限制。
- 音频 → Lyria：选 `zhenzhen/lyria-4`。填写 1–5000 字符的音乐提示词，可附一段器乐 MP3/WAV（不超过 10 MiB）。本地导入检查单声道或立体声及 3–300 秒时长，上传后通过 `metadata.audio_urls` 传公开 HTTPS 地址；直接传入的 HTTPS 地址不在本地解码。每次输出一首 MP3。未设置 `lyriaModel` 的旧节点仍使用 Flow Music，原九项操作保留。
- 对照[渠道文档](https://api.seedance.nz/docs/llms.txt)和[参考节点上游版本](https://github.com/T8mars/ComfyUI_Seedance/tree/cd5333b19deb46e99421b29f490e1cb359add91c)。视频与音频分别走 `/v1/video/generations` 和 `/v1/audio/generations`，恢复时只查询原任务，不重交生成。

## 可导入的画布工作流

导入后在本机设置里配置平价小屋密钥；带参考的示例需要先在上传节点选择自己的文件。

| 模型 | 工作流 |
| --- | --- |
| Flash 特价版 | [文生视频](workflows/seedance-2.6-flash-lowprice-text.json) · [图片参考](workflows/seedance-2.6-flash-lowprice-image.json) · [图、视频、音频联合参考](workflows/seedance-2.6-flash-lowprice-reference.json) |
| Lyria 4 | [文字作曲](workflows/zhenzhen-lyria-4-text.json) · [器乐参考](workflows/zhenzhen-lyria-4-reference.json) |

## 验证范围

- 实网各一次纯文本生成。提交、轮询均为 HTTP 200，任务完成后下载并完整解码：视频 H.264/AAC、1280×720、4.064 秒；音乐 MP3、48 kHz 立体声、44.808 秒。
- 相关回归 150 项通过，含五份工作流的导入、连线、模型恢复和参数边界。见 [后端测试](../tests/flashLyria.test.cjs)和[前端测试](../tests/flashLyriaFrontend.test.ts)。
- [隔离 Electron 画布](../scripts/verify-dec19-media-canvas.cjs)使用临时库和模拟渠道，验证视频纯文字、图片参考、文字作曲、器乐参考四个场景。三类联合参考另有请求组装测试。参考输入未作付费生成，未验安装版。
