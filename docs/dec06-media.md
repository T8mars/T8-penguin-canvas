# 2026-12-06 · 平价小屋图像、视频与语音转写

全部模型走贞贞的平价 AI 小屋；对照 [官方 API 合同](https://api.seedance.nz/docs/llms.txt)，复用现有素材上传、运行账本、结果下载和原任务恢复。发布进度见 [v3.6.2](release-v3.6.2.md)。

| 节点 | 入口和行为 | 实网样例 |
| --- | --- | --- |
| 图像 | **RMBG**：`comfyui-rmbg3-background-removal`，单图，主体描述可空 | 512×512 透明 PNG，实际存在透明像素 |
| 图像 | **Kandinsky**：`comfyui-kandinsky-imagesr-2`，单图，选 2K／4K | 2048×2048 PNG |
| 图像 | **Flux** 增加 `flux-3.1-image`，最多 10 张有序参考图 | 单参考图编辑、1K PNG；旧 Flux 默认不变 |
| 图像 | **Recraft**：`recraft-v2`，仅文生 | 16:9 官方示例出 WebP；首次任务上游报错，未重交原任务 |
| 视频 | **FlashVSR 视频超分**增加 `comfyui-flashvsr-plus-2k`，旧版仍为默认 | 2560×1440、24 fps、6 秒，有原音轨 |
| 视频 | **Vivix**：V1.2 Global／Auto／Fast／Ultrafast，支持文生、首尾帧和多模态参考 | 四个模型均完成：文生 3 个，Auto 单首帧 1 个 |
| 视频 | **PixVerse**：V6 Max 国内／海外各有 I2V、T2V；I2V 只用一张首帧，不发比例 | 四个模型均完成，各一段；实测使用 1 秒、关闭原生音轨 |
| 音频 | **MAI**：`mai-transcribe-2.5`，multipart 同步转写；详细 JSON 支持请求分段、逐词和说话人 | WAV 实测 HTTP 200、返回完整英文转写；时间戳及说话人字段由确定性回归覆盖 |

Vivix / PixVerse 的项目内时长使用整数；真实上游对 JSON number 返回 HTTP 400，出站改用 string。两种视频模式都不使用旧模型的字段或端点。13 份真实媒体已保存并完整解码；第 14 个结果是同步文本。此次未做完整画布点击或安装版验收。

14 份无凭据工作流在 [workflows](workflows/)；可运行 `node scripts/generate-dec06-media-workflows.cjs` 复现。回归见 [后端](../tests/dec06Media.test.cjs) 和 [前端](../tests/dec06MediaFrontend.test.ts)。
