# Seedance 折扣版与香蕉3低价分层

渠道：贞贞的平价AI小屋。常规版不迁移，旧模型参数与默认值不变。

| 画布入口 | 模式与限制 | 工作流 |
| --- | --- | --- |
| 视频 → Seedance 2.0 ／ SD2.0 | 文生 480p/720p；首尾帧与多模态可选至 4K。4–15 秒／自动，多参上限 9 图、3 视频、3 音频。 | [视频 i2v](workflows/seedance-2.0-discount-i2v.json) / [SD2.0 i2v](workflows/seedance-2.0-discount-i2v-sd20.json) · [视频 multi](workflows/seedance-2.0-discount-multi.json) / [SD2.0 multi](workflows/seedance-2.0-discount-multi-sd20.json) · [视频 t2v](workflows/seedance-2.0-discount-t2v.json) / [SD2.0 t2v](workflows/seedance-2.0-discount-t2v-sd20.json) |
| 视频 → Seedance 2.5 ／ SD2.5 | 三种模式均为 480p/720p，4–30 秒／自动，多参上限 30 图、10 视频、10 音频。 | [视频 i2v](workflows/seedance-2.5-discount-i2v.json) / [SD2.5 i2v](workflows/seedance-2.5-discount-i2v-sd25.json) · [视频 multi](workflows/seedance-2.5-discount-multi.json) / [SD2.5 multi](workflows/seedance-2.5-discount-multi-sd25.json) · [视频 t2v](workflows/seedance-2.5-discount-t2v.json) / [SD2.5 t2v](workflows/seedance-2.5-discount-t2v-sd25.json) |
| 图像 → 香蕉3 | 1 张源图，3–6 个同尺寸有序 PNG 图层；支持逐层描述及 1K/2K/4K，不传 Seed。 | [低价分层](workflows/zhenzhen-image-nb-3-layer-decomposition-lowprice.json) |

折扣版三种模式均要求提示词，首尾帧模式跟随首帧比例；本节点提供首帧和可选尾帧。音频固定开启，不送末帧输出、草稿、编辑、续写或未确认的种子/格式字段。

[官方文档](https://api.seedance.nz/docs/llms.txt)记录香蕉3低价分层；本次读取的文档及指定 ComfyUI 本地参考树未发现折扣版细项，视频身份和边界另以已认证目录、官方非生成预估接口及真实提交结果校验。高分辨率、上限和组合仅验证参数，不代表在每种边界都生成过。

实网：六个视频均请求 4 秒/480p，各提交一次并下载、完整解码；六件成品均为 H.264 + AAC。香蕉3实测三张 1360×765 PNG，首层无透明通道，另两层含透明像素；正式后端以原任务 GET 复核了全部七件结果以及层顺序 0、1、2。未重交。所有示例不含密钥、真实任务 ID 和签名链接。

开发版变更，未打包或发布。
