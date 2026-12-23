# 平价小屋：短剧、超分、图像、语音和文本向量

2026-12-24 · [v3.7.3](release-v3.7.3.md)。按[渠道文档](https://api.seedance.nz/docs/llms.txt)和[参考节点上游版本](https://github.com/T8mars/ComfyUI_Seedance/tree/e7722b0c8cd7b8660586935ff273c8d041f2a53b)核对。本地参考副本尚未包含本批模型，未修改该项目。

## 画布入口

- 视频创作 → Minimax H3 Lowprice：短剧支持 3–15 秒，选填 9 图和 3 音频（合计不超过 15 秒、10 MiB）。提示词用 `<Picture 1>` 和 `<Audio 1>` 引用。视频创作 → Video Upscaler：阿里云输入一个 MP4/MOV，码率 1–20 Mbps，默认 10，放大两倍、最高 4K。旧超分仍使用原协议。
- 图像 → Moss Image：Krea2 仅文生图，1–4000 字符，1K/2K/4K、五种比例；JC 和人像模型独立。
- 音频 → Inworld / Voxtral：同一栏切换合成或转写。合成选择音色；Inworld 支持语速，非 Flash 版可设置朗读指令。转写接一段音频，选填语言；详细 JSON 显示词级或句级时间。
- LLM → 文本向量：整段、逐行或 JSON 字符串数组，按原顺序输出向量 JSON，可保存或接输出素材。多条输入显示与第一条的余弦相似度（最多显示 10 项）；不同模型的向量不可直接比较。LLM → 结构化决策：SubQ 支持文本加最多 16 张图片，支持单选、是非和有序评分。原有 GM 决策仍默认选中，普通聊天不变。

## 验证和工作流

20 个模型各进行一次真实请求。六个异步任务只查询原任务，结果经公共下载通道取得并完整解码。其余为同步转写、决策和向量，未用聊天接口替代。每个示例均可单独导入，需要素材的示例请自行添加输入；不含密钥、任务 ID、签名 URL 或用户素材。

| 模型 | 实网结果 | 工作流 |
| --- | --- | --- |
| `minimax-h3-turbo/se-tudou-drama` | 864×480 h264 | [示例](workflows/minimax-h3-turbo-se-tudou-drama.json) · [带参考](workflows/minimax-h3-turbo-se-tudou-drama-reference.json) |
| `comfyui-moss-krea2` | 768×1024 png | [示例](workflows/comfyui-moss-krea2.json) |
| `aliyun-video-superres` | 1280×720 h264 | [示例](workflows/aliyun-video-superres.json) |
| `inworld-tts-2-flash` | pcm_s16le, 24000 Hz, mono | [示例](workflows/inworld-tts-2-flash.json) |
| `inworld-tts-2` | pcm_s16le, 24000 Hz, mono | [示例](workflows/inworld-tts-2.json) |
| `inworld-stt-1.5` | 中文 16 字符，1 段，7 个词 | [示例](workflows/inworld-stt-1.5.json) |
| `voxtral-mini-tts-3.1` | pcm_s16le, 24000 Hz, mono | [示例](workflows/voxtral-mini-tts-3.1.json) |
| `voxtral-mini-transcribe-3.1` | 中文 16 字符，1 段 | [示例](workflows/voxtral-mini-transcribe-3.1.json) |
| `voxtral-small-transcribe-3.1` | 中文 16 字符，1 段 | [示例](workflows/voxtral-small-transcribe-3.1.json) |
| `zhenzhen/subq-snap-1.3` | 图文混合；choice、noul、score 均返回 | [示例](workflows/zhenzhen-subq-snap-1.3.json) · [带参考](workflows/zhenzhen-subq-snap-1.3-image.json) |
| `zhenzhen/pplx-embed-v1-0.6b` | 2 × 1024 维 | [示例](workflows/zhenzhen-pplx-embed-v1-0.6b.json) |
| `zhenzhen/voyage-4-lite` | 2 × 1024 维 | [示例](workflows/zhenzhen-voyage-4-lite.json) |
| `baai/bge-m3` | 2 × 1024 维 | [示例](workflows/baai-bge-m3.json) |
| `qwen/qwen3-embedding-4b` | 2 × 2560 维 | [示例](workflows/qwen-qwen3-embedding-4b.json) |
| `qwen/qwen3-embedding-8b` | 2 × 4096 维 | [示例](workflows/qwen-qwen3-embedding-8b.json) |
| `zhenzhen/gm-embedding-001` | 2 × 3072 维 | [示例](workflows/zhenzhen-gm-embedding-001.json) |
| `zhenzhen/gm-embedding-2` | 2 × 3072 维 | [示例](workflows/zhenzhen-gm-embedding-2.json) |
| `zhenzhen/text-embedding-3-large` | 2 × 3072 维 | [示例](workflows/zhenzhen-text-embedding-3-large.json) |
| `zhenzhen/text-embedding-3-small` | 2 × 1536 维 | [示例](workflows/zhenzhen-text-embedding-3-small.json) |
| `zhenzhen/text-embedding-ada-002` | 2 × 1536 维 | [示例](workflows/zhenzhen-text-embedding-ada-002.json) |

自动回归覆盖 22 份工作流的导入、连线与模型身份，20 个模型的实际前端请求函数 → 本地代理 → 模拟渠道，以及 6 条异步查询。实网按模型取样，不代表所有参数组合或参考素材均已实测。隔离 Electron 画布（模拟渠道）验证短剧和 Krea2；其余未完成界面验收，按用户要求停止启动画布。安装版现场验证待补，打包状态见[版本记录](release-v3.7.3.md)。
