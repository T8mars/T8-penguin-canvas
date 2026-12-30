# 小屋 ComfyUI 应用、Kling 4.5 参考图与 Seedance 2.6 Global Flash

2026-12-26 · [v3.7.4](release-v3.7.4.md)。对照[官方索引](https://api.seedance.nz/docs/llms.txt)与[参考节点 v0.28.35](https://github.com/T8mars/ComfyUI_Seedance/blob/acca28e423231830b0c083da8a086572562159f6/core/studio_models.py)。24 个型号中 23 个取得实网结果并完整解码。**H3 人物替换未通过，作为已知限制保留，待渠道排查。**

## 12 月 28 日新增应用：MJ 2.5D 与 YuE2 V2

- **图像创作 → MJ 2.5D 文生图**：[工作流](workflows/comfyui-mj-25d.json) · [完整文档，搜索 `comfyui-mj-25d`](https://api.seedance.nz/docs/llms-full.txt)。只接收文本（最多 4000 字符），画幅默认 9:16，像素量 0.1–2 MP，放大倍数 1–2，后两项默认 2。实网已返回单张 PNG，下载并完整解码为 2176×3840。
- **音乐生成 → YuE2 V2**：[纯音乐](workflows/comfyui-yue2-v2.json) · [分段歌词歌曲](workflows/comfyui-yue2-v2-song.json) · [接口文档](https://api.seedance.nz/docs/guide-comfyui-yue2-v2.txt)。提示词描述曲风、乐器和人声，歌词与 ABC 乐谱可选，关闭规划时不可填乐谱。时长上限 0–360 秒，默认 120，0 使用模型默认值。结果为 FLAC。
- **12 月 30 日 YuE2 实网复测通过（2/2）**：两份工作流各提交一次，经画布生成服务和本地代理完成轮询、下载与完整解码。纯音乐约 120 秒，分段歌词歌曲约 60 秒，均为 48 kHz 双声道 FLAC，音量检测均非静音。12 月 28 日两次任务均失败，其中歌曲返回 `provider_unavailable`；本次未改请求参数。此结果不代表安装版界面或歌曲听感验收。

## 入口与工作流

- 视频创作 → Kling：旧图生流程仍用首帧和可选尾帧。切到多图参考后按顺序使用 1–9 张图，提示词中用图1、图2 或 Image 1、Image 2 引用。实测两张图生成 480p 样片，再用样片任务号转出 1080p。正片只接受同账号 14 天内成功的 480p 样片，不能重传素材或改提示词。[首尾帧](workflows/kling-v4.5-preview-i2v.json) · [多图参考](workflows/kling-v4.5-preview-i2v-reference.json) · [样片转正片](workflows/kling-v4.5-preview-draft-to-video.json)。
- 视频创作 → Seedance 2.6 和独立 SD2.6 节点均支持 Global Flash：480p、720p、native1080p；多模态最多 10 图、5 视频、5 音频。三个型号均有实网成片，两个入口分别验证工作流导入与请求构造，不重复计为六条实网任务。

| Global Flash | 视频创作 | 独立 SD2.6 |
| --- | --- | --- |
| 文生视频 | [导入](workflows/seedance-2.6-global-flash-t2v-video-node.json) | [导入](workflows/seedance-2.6-global-flash-t2v.json) |
| 图生视频 | [导入](workflows/seedance-2.6-global-flash-i2v-video-node.json) | [导入](workflows/seedance-2.6-global-flash-i2v.json) |
| 多模态 | [导入](workflows/seedance-2.6-global-flash-multi-video-node.json) | [导入](workflows/seedance-2.6-global-flash-multi.json) |

新增一个独立的「小屋 ComfyUI 应用」节点。选择分类与应用后，按提示连接素材，箭头调整同类输入顺序。角色卡保留 3 张图，动漫转真人保留 6 张效果和 1 张对比图。音色复刻仅使用已获授权的录音。H3 续写启用上下文时上一段在前，H3 人物替换则原片在前。优化提示词为可选的额外付费项，默认关闭。

| 分类 | 应用 / 工作流 | 实网验证 |
| --- | --- | --- |
| 图像创作 | [虚拟试衣 · `comfyui-qwen-2511-tryon`](workflows/comfyui-qwen-2511-tryon.json) | 1 张图已解码 |
| 图像创作 | [角色卡 · `comfyui-character-card`](workflows/comfyui-character-card.json) | 3 张图已解码 |
| 图像创作 | [动漫转真人 · `comfyui-anime-to-photo`](workflows/comfyui-anime-to-photo.json) | 7 张图已解码 |
| 图像创作 | [局部重绘 · `comfyui-flux-2-klein-inpaint`](workflows/comfyui-flux-2-klein-inpaint.json) | 1 张图已解码 |
| 图像创作 | [观澜文生图 · `comfyui-moss-guanlan`](workflows/comfyui-moss-guanlan.json) | 1 张图已解码 |
| 语音合成 | [音色与情绪 · `comfyui-indextts2`](workflows/comfyui-indextts2.json) | 音频已解码 |
| 语音合成 | [音色复刻 · `comfyui-voxcpm2`](workflows/comfyui-voxcpm2.json) | 音频已解码 |
| H3 视频 | [数字人 · `comfyui-h3-selflift-avatar`](workflows/comfyui-h3-selflift-avatar.json) | 视频已解码 |
| H3 视频 | [音乐数字人 · `comfyui-h3-selflift-scene`](workflows/comfyui-h3-selflift-scene.json) | 视频已解码 |
| H3 视频 | [音频驱动 · `comfyui-h3-audio`](workflows/comfyui-h3-audio.json) | 视频已解码 |
| H3 视频 | [视频续写 · `comfyui-h3-continue`](workflows/comfyui-h3-continue.json) | 视频已解码 |
| H3 视频 | [双采样视频 · `comfyui-h3-selflift-dual`](workflows/comfyui-h3-selflift-dual.json) | 视频已解码 |
| H3 视频 | [三图音乐视频 · `comfyui-h3-selflift-mv`](workflows/comfyui-h3-selflift-mv.json) | 视频已解码 |
| 动作与换角 | [H3 角色替换 · `comfyui-h3-character-swap`](workflows/comfyui-h3-character-swap.json) | 视频已解码 |
| 动作与换角 | [H3 人物替换 · `comfyui-h3-person-swap`](workflows/comfyui-h3-person-swap.json) | HTTP 400，未出片 |
| 动作与换角 | [Wan 舞蹈迁移 · `comfyui-wan-animate-dance`](workflows/comfyui-wan-animate-dance.json) | 视频已解码 |
| 动作与换角 | [Wan 全身动作 · `comfyui-wan-animate-motion`](workflows/comfyui-wan-animate-motion.json) | 视频已解码 |
| 视频生成与处理 | [Seedance 2.5 特价 · `seedance-2.5-lowprice`](workflows/seedance-2.5-lowprice.json) | 视频已解码 |
| 视频生成与处理 | [深度视频 · `comfyui-depthcrafter`](workflows/comfyui-depthcrafter.json) | 视频已解码 |

## H3 人物替换：供渠道复查

- 北京时间 2026-12-26 23:27:34，按[人物替换示例](https://api.seedance.nz/docs/guide-comfyui-h3-person-swap.txt)关闭上下文，仅保留第一段视频。独立脚本直接请求渠道，不经过画布或本地代理。请求体和画布生成的 JSON 经深比较一致。除链接外，复现参数如下。
- 素材：1 张不透明 640×360 PNG；1 段 257117 字节的 MP4，H.264、640×360、24 fps、120 帧、5.000 秒、双声道 AAC 48 kHz。用官方上传接口回传后，两个地址均可读取，类型及字节与原件一致。
- 同格式请求预估 HTTP 200，0.14 元；正式提交 HTTP 400，`invalid_parameter`，`Use an MP4 file up to 40 MiB`，未返回任务号。此前分别测试不同编码的原片和双视频上下文，也未获任务号。渠道确认人物替换及续写都曾在 Bridge 视频预检阶段被拒，尚未进入生成。续写的实网成功记录为不带视频的独立生成，不能代替带视频验证。**不要自动重试，不得用角色替换代替人物替换计为成功。**

```json
{
  "model": "comfyui-h3-person-swap",
  "prompt": "Keep the movements of the source performer.",
  "images": ["<角色图 HTTPS 链接>"],
  "metadata": {
    "video_url": ["<原片 HTTPS 链接>"],
    "context_enabled": false,
    "source_compression": "0.5MP",
    "duration_seconds": 5,
    "resolution": "0.5MP"
  }
}
```

### 12 月 27 日：视频读取对照（不创建生成任务）

同一原片由官方接口重新上传，使用返回的同一签名链接。HEAD 返回 403；GET 请求 0–31 和 0–65535 两个字节范围均返回 206，总长 257117，`ftyp` 及字节与本地一致；完整 GET 为 200，内容逐字节一致。请核查 Bridge 是否使用 HEAD 读取视频大小或遇到 403 后中止。若是，建议对原始签名链接发起受限的 Range GET，从 Content-Range 获取总长度，并保留 40 MiB、媒体类型和地址安全校验。未取得 Bridge 调用日志前，不将 HEAD 认定为唯一根因。

## 实现与验证边界

应用定义见 [nzComfyApps.json](../backend/src/shared/nzComfyApps.json)，工作流由[生成器](../scripts/generate-nz-comfy-app-workflows.cjs)维护，31 份均不带真实素材、密钥、任务号或下载地址。扩展应用需同步接口校验、端口、共享能力清单、历史与恢复、工作流和测试。

回归覆盖[导入与协议](../tests/nzComfyApps.test.ts)、[客户端到代理及上游拒绝](../tests/nzComfyAppRoutes.test.ts)、[双语界面与运行回调](../tests/nzComfyAppUi.test.ts)。Node 254 项、Electron 运行时临时库及 Creator 39 项通过。补齐历史面板 39 个既有参数的中英文标签。界面测试使用隔离组件和模拟网络，非完整画布或安装包实测。H3 人物替换后续需确认渠道修复或取得成功样片，再按原模型验证任务受理、轮询、下载和解码。
