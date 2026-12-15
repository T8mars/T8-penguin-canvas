# 平价小屋媒体模型 · 2026-12-16

渠道仅「贞贞的平价AI小屋」，原模型及默认值不变。按 [官方接口](https://api.seedance.nz/docs/llms.txt) 与本地 ComfyUI_Seedance 参考项目核对；参考项目未找到这些新模型 ID，以官方合同和实网响应为准。

| 入口 | 合同和实测 |
| --- | --- |
| 音频 → Suno → 音乐生成 | 新增 `v6.1`。实测返回 2 条可解码音轨，不改变工坊版本或其他 Suno 动作。 |
| 图像 → Ideogram | `zhenzhen-ideogram-4.6`，不接图为文生图，1–6 参考图可编辑；支持 1k/2k/4k，每次 1 张。实测文生和单参考图编辑各一条。 |
| 视频 → PixVerse | `pixverse-v7`，文生/单图首帧/混合参考，3–60 秒，音频默认关；单图作混合参考须显式选 reference。实网测单图参考，文生及首帧覆盖协议回归。 |
| 视频 → Kling | 4.5 Preview 文生、图生和样片转高清。实测文生 848×480、双帧图生 384×384、文生样片增强 1888×1072（1080p 档）。样片转换首次 HTTP 读取超时，通过任务列表定位原任务并继续查询，未重复提交。官方写支持仅尾帧，上游本次报 `1201 Last frame without first frame is not supported`，因此画布要求首帧。 |
| 视频 → 视频分割 | `comfyui-miaoshou-segment-video`，仅一个不超过 120 秒的 MP4/MOV，不传提示词；保留全部无声片段。6 秒自制三镜头实测输出三段 2 秒 H.264，均可完整解码。 |

## 工作流

- [Suno v6.1](workflows/suno-v6.1.json)（两个输出口）
- Ideogram：[文生图](workflows/zhenzhen-ideogram-4.6.json) / [参考图编辑](workflows/zhenzhen-ideogram-4.6-edit.json)
- PixVerse V7：[文生](workflows/pixverse-v7.json) / [首帧](workflows/pixverse-v7-frame.json) / [参考](workflows/pixverse-v7-reference.json)
- Kling 4.5 Preview：[文生](workflows/kling-v4.5-preview-t2v.json) / [图生](workflows/kling-v4.5-preview-i2v.json) / [480p 样片转高清](workflows/kling-v4.5-preview-draft-to-video.json)（填 14 天内本人样片 ID）
- [视频分割](workflows/comfyui-miaoshou-segment-video.json)（接一段源视频）

## 验证边界

实网结果均下载并完整解码；另用独立临时库的 Electron 画布、生产路由和确定性上游验证七个入口，视频分割落盘、保存和下载列表均保持 3 段顺序。专项 97 项、Electron Creator 12 项通过。发布状态见 [v3.6.9](release-v3.6.9.md)；不代表全部规格或用户现场已验证。实网响应、测试日志和回滚事务在本机证据目录，不放入工作流。
