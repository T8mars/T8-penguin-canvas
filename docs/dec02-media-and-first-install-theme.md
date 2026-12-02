# 混元 3D v3.6、Seed Audio 1.5、Anima Base 与首次安装主题

2026-12-02 开发验证；已随 [v3.6.0](release-v3.6.0.md) 发布。模型均接入贞贞的平价AI小屋。依据[官方 API 合集](https://api.seedance.nz/docs/llms.txt)，并只读核对 ComfyUI_Seedance 的媒体上传、异步查询和下载代码；该参考工作树没有这八个精确型号。

| 入口 | 模型与可导入工作流 | 输入和结果 |
| --- | --- | --- |
| 3D → Hunyuan 3D | [hunyuan3d-v3.6-text-to-3d](workflows/hunyuan3d-v3.6-text-to-3d.json) | 提示词、风格、白模或纹理、面数／严格模式；保存 GLB 与返回的附件 |
| 3D → Hunyuan 3D | [hunyuan3d-v3.6-image-to-3d](workflows/hunyuan3d-v3.6-image-to-3d.json) | 1–8 个有序视角，首张正面，支持设定其余视角；纹理模式可选 PBR、2K/4K/8K、格式、无缝纹理与烘焙光照；多视图可设 AO |
| 音频 → Seed Audio | [dola-seed-audio-1.5](workflows/dola-seed-audio-1.5.json) | 在提示词写出完整台词，可描述音效、音乐；参考图和音频不可混用 |
| 音频 → Seed Audio | [dola-seed-audio-1.5-video-dubbing](workflows/dola-seed-audio-1.5-video-dubbing.json) | 提供中／英对白视频并选择目标语言；不需要提示词。输出翻配视频和上游返回的全部音轨 |
| 音频 → Seed Audio | [dola-seed-audio-1.5-separation](workflows/dola-seed-audio-1.5-separation.json) | 一段混合 WAV/MP3 与分轨描述；保留全部音轨及上游标签 |
| 音频 → Seed Audio | [dola-seed-audio-1.5-video-voice-over](workflows/dola-seed-audio-1.5-video-voice-over.json) / [doubao-seed-audio-1.5-video-voice-over](workflows/doubao-seed-audio-1.5-video-voice-over.json) | 一段视频与完整台词，可选音频参考；仅输出配音音频 |
| 图像 → Anima | [Anima-base-t2i](workflows/anima-base-t2i.json) | 仅文生图，8 种比例、默认 1:1；旧 Anima-v1 保持默认 |

3D 原有 v3.1 参数与默认保持不变。Seed Audio 视频翻配提交及查询使用视频接口，其他四款使用音频接口；恢复只查原任务，不重放付费请求。工作流不含账户凭据、媒体样本、任务身份或结果链接；带素材的示例导入后需填入自己的文件。

推广面板按钮与说明使用“老站”（英文 Original site），仍链接 `ai.t8star.org`。首次安装的 Electron 空白用户配置使用“科技风／黑夜”；已有本地配置优先，旧配置即使无主题记录也沿用旧默认。普通网页和开发版默认未改。

## 验证范围

- 八款均经真实提交、原任务查询和结果下载。Anima 1248×832 PNG 完整解码；五款音频路径均完成解码，其中分离保留两轨，翻配保留视频与音轨，两个 voice-over 只返回音频。
- 混元文生和图生均验证白模 GLB、文件内声明长度和网格结构。图生纹理请求第一次收到 403，无已受理任务；同参数估价与上传通过，随后以单图白模新请求通过，不宣称纹理生成已经验证。Dola 文生音频首次因无完整台词进入失败终态；明确补足台词的新请求通过。两次初始失败均保留，未重放原提交。
- 最终 130 项定向与相邻回归、10 项 Electron 原生数据库恢复回归通过，涵盖原任务恢复、模型归属、翻配双类型输出、工作流实际导入和旧主题保留。扩展 G2.6/Krea 组合的 3 项失败在修改前基线与修改后均复现，未更改旧功能。类型检查、双语与能力目录同步通过；非完整安装版验收。私有脱敏报告位于 `local-private/dec02-models/`。
- 用真实 Windows Electron 和隔离临时配置验证首装识别：获取单实例锁时会自动创建 `lockfile`，因此必须在锁之前判断是否为空、获取锁后才写标记。空白配置写入标记，已有配置不写；没有读取真实用户配置或进行正式安装升级。
