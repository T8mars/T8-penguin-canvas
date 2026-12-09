# FLUX 3.1 Video / 视频去字幕

- 贞贞的平价 AI 小屋。旧 Flux3 家族 ID `flux-3-video`、默认子模型及八个旧 SKU 保持原样，只将其展示名改为 Flux3.1；新增 `flux-3.1-video`。独立“视频去字幕”菜单仅包含 LTX。
- [渠道 API 合同](https://api.seedance.nz/docs/llms.txt)：两个模型均走 `POST /v1/video/generations` 与原任务查询。FLUX 3.1：5–20 秒、720p/1080p/2K/4K、low/high；自动模式按输入选择文生、单张首帧或参考生，支持显式单图参考，图／视频／音频合计不超过 8。始终有音轨，不发送旧版草稿、seed、负面提示词或尾帧参数。LTX：一段 5–20 秒 MP4/MOV，本地探测后上传，不传 prompt。下载、运行历史与恢复使用共享链路。
- T8 工作流：[LTX 视频去字幕](workflows/ltx-subtitle-watermark-remove.json) · [FLUX 文生](workflows/flux-3.1-video-text.json) · [FLUX 首帧](workflows/flux-3.1-video-frame.json) · [FLUX 混合参考](workflows/flux-3.1-video-reference.json)。素材槽为空，不带凭据、任务 ID 或产物链接。
- FLUX 文生、首帧、图+视频参考的三条实网任务已提交、轮询、下载并全解码；每条实测 1280×704、121 帧，包含 AAC 音轨。混合参考模板额外可接音频，音频参考组合未作实网出片验收。
- LTX 两条自制样片都返回 SUCCESS 并可全解码，但效果未通过：第一次源画面被替换；第二次输出仍能读到原字幕，而且生成了源片没有的人脸。第一次只读复查的外层与嵌套 URL 返回相同字节，未发现客户端选错结果。未重交原任务；不将服务返回成功当作去字幕通过。
- 验证：41 项协议、模板及相邻回归，22 项 Electron/SQLite 执行与恢复回归，类型检查和能力清单同步通过。
- 开发版未打包、未发布；原生安装版和用户现场未验。
