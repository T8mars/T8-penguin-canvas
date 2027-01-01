# 平价小屋模型与工作流

从[小屋文档索引](https://api.seedance.nz/docs/llms.txt)核对接口。Qwen Audio 4 与 SD2.6 Discount 的公开索引不全，另按 ComfyUI_Seedance 的 jan01_models、seedance_discount 及实际返回核对。工作流是可导入的画布片段，未保存密钥、输出、任务 ID 或用户素材。导入后在设置中配置平价小屋 Key，按上传节点提示添加自己的素材。

| 入口 | 可导入工作流 | 用法 |
| --- | --- | --- |
| 图像 → MJ → Imagine → 高级参数 | [midjourney-v9](workflows/midjourney-v9.json) | Version 选 9，Fast；HD、Thinking 分别计费。不改变 Niji 的默认版本。 |
| 图像 → Qwen Image | [qwen-image-3.5-t2i](workflows/qwen-image-3.5-t2i.json)、[qwen-image-3.5-i2i](workflows/qwen-image-3.5-i2i.json) | 1–3000 字符，1–6 张输出。图生图按序连接 1–10 张图，每张 ≤10 MB；透明背景与一致性编辑互斥。 |
| 音频 → Qwen-TTS | [qwen-audio-4-tts](workflows/qwen-audio-4-tts.json)、[qwen-audio-4-asr](workflows/qwen-audio-4-asr.json) | TTS 输入文本，直接输出 WAV / MP3；ASR 输入一段音频，从文本端口输出。 |
| 视频 → 插帧模型 | [comfyui-astra-fi](workflows/comfyui-astra-fi.json) | 一段 5–45 秒 MP4/MOV，最高 1920×1080、60 fps。目标须高于源帧率且 ≤120，示例默认 60。 |
| 视频 → 视频去字幕 | [smart-erase](workflows/smart-erase.json) | 仅输入视频，选字幕、水印或全部。手动模式的规则为 JSON 数组，时间以秒计、坐标为 0–1。 |
| 视频 → Magi | [magi-2-5](workflows/magi-2-5.json) | 1080p、4–30 秒，最多 50 张图、10 个视频、10 个音频。视频或音频每段至少 2 秒。 |
| 视频 → Seedance 2.6 | [seedance-2.6-discount-t2v-video-node](workflows/seedance-2.6-discount-t2v-video-node.json)、[seedance-2.6-discount-i2v-video-node](workflows/seedance-2.6-discount-i2v-video-node.json) | 折扣版，4–30 秒，720p / 1080p / 2k / 4k。 |
| SD2.6 | [seedance-2.6-discount-t2v](workflows/seedance-2.6-discount-t2v.json)、[seedance-2.6-discount-i2v](workflows/seedance-2.6-discount-i2v.json) | 相同接口。图生提供首帧，可选同比例尾帧。 |
| 小屋 ComfyUI 应用 → 视频生成与处理 | [drama-script](workflows/drama-script.json) | 按顺序连接同分辨率的硬字幕视频，输出可连至下游的剧本文本。按用量计费。 |
| 小屋 ComfyUI 应用 → 视频生成与处理 | [comfyui-everworld-omni-1](workflows/comfyui-everworld-omni-1.json) | 1–2 张参考图，16:9。 |
| 小屋 ComfyUI 应用 → H3 视频 | [comfyui-h3-dasiwa-avatar](workflows/comfyui-h3-dasiwa-avatar.json)、[comfyui-h3-singularity-v3](workflows/comfyui-h3-singularity-v3.json) | 数字人：提供参考图、音频、提示词，音频不能短于目标时长。 |
| 小屋 ComfyUI 应用 → H3 视频 | [comfyui-h3-dasiwa-v6](workflows/comfyui-h3-dasiwa-v6.json)、[comfyui-h3-video-edit](workflows/comfyui-h3-video-edit.json) | Dasiwa V6 使用 1–9 张图；视频编辑需另接 5 秒以上 MP4，默认同时保留成片和对比片。 |
| 小屋 ComfyUI 应用 → 图像创作 | [comfyui-mj-25d](workflows/comfyui-mj-25d.json) | 沿用已验证的 MJ 2.5D，非 MJ V9。 |

## 验证范围

- 新增 18 份并复用 1 份。两种 SD2.6 节点共用协议，每个折扣型号只做一次实网生成。合计 14 个新型号有实网结果，13 个媒体文件完整解码，另有 ASR 文本及 572 字符的剧本。H3 编辑有两个视频结果。
- Qwen 4 TTS 实网 WAV 为流式占位长度，原始文件严格解码失败。用修复后的生产解析器重放同一响应，仅修正 RIFF、data 长度，音频采样逐字节相同并严格解码成功。未额外付费重发。
- [MJ V9](https://www.zzai.app/docs/mj-imagine.html) 和 [Magi 2.5](https://www.zzai.app/docs/magi-2.html) 仅验证参数、节点和工作流，没有提交真实生成。MJ 2.5D 见[既有验证](nz-comfy-apps.md)。实网只覆盖代表性输入，不代表所有选项、素材或成片效果均通过。剧本实测为直接返回文本；文件包分支未实网验证。
