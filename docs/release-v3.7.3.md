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
