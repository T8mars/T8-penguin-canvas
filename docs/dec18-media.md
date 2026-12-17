# 平价小屋：Suno、Muse 2 和视频去字幕（2026-12-18）

仅影响贞贞的平价AI小屋；工坊渠道不变。旧 Muse Image / Muse Video 和 LTX 模型保留在同一选择器。依据：[平价小屋 API 文档](https://api.seedance.nz/docs/llms.txt)。

| 入口 | 工作流 |
| --- | --- |
| 音频 → Suno → 音乐生成 → v6.1-wild | [Suno Wild](workflows/suno-v6.1-wild.json) |
| 音频 → Suno → suno-download | [Suno 下载](workflows/suno-download.json) |
| 图像 → Muse Image → zhenzhen-image-muse2 | [Muse Image 2](workflows/zhenzhen-image-muse2.json) |
| 视频 → Muse Video → zhenzhen-video-muse2 | [Muse Video 2](workflows/zhenzhen-video-muse2.json) |
| 视频 → 视频去字幕 → volc-subtitle-erase | [标准模式](workflows/volc-subtitle-erase.json) · [高精度模式](workflows/volc-subtitle-erase-high-precision.json) |

- **Suno 下载**：填生成任务的 task_id 和歌曲序号（从 1 开始）；一次可选 MP3、M4A、WAV，下载按钮保留在节点内。旧导出 WAV 入口兼容。生成工作流保留已保存的版本；退役版本须手动切换，不静默迁移。
- **Muse 2**：0–10 张按顺序提交的参考图，总计最多 11 MiB；本地支持 PNG/JPEG/WebP。图像输出单张 WebP，1K/2K/4MP。视频为带原声的 720p MP4，4–30 秒；首帧要求一张图，参考模式要求至少一张。
- **Volc**：无需提示词，一次接一条视频。高精度模式才传去除范围、编码优先。当前本地 MP4/MOV/M4V 上传上限 50 MiB；大文件与 WebM 需服务端能读取的公开地址并通过媒体验证，模型上限 500 MB。旧方案显示完整 ID `ltx-subtitle-watermark-remove`。
- 实网：Suno Wild 两首、同一源歌曲三种格式、两条 Muse 参考任务、Volc 一条高精度任务均得到可解码结果。M4A 实际封装为 MP4 家族的 Opus 音轨。去字幕样片第 3 秒确认字幕被移除；标准模式未单独付费提交。六个工作流均用独立数据库在真实 Electron 走完提交、轮询和落盘；该项使用固定测试响应，不重复扣费。
