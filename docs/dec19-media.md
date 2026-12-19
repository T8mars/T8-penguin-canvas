# 平价小屋：Seedance 2.6、Magi 按次、Step Audio 和结构化决策

纳入 [v3.7.1](release-v3.7.1.md)。渠道均为贞贞的平价 AI 小屋。参数依据 [平台 API 文档索引](https://api.seedance.nz/docs/llms.txt) 和 ComfyUI_Seedance 参考实现（12/19 只读核对 `eb7028717b2b8208f773d5402a55f29c793c516e`；原 F 盘检出未改）。

| 入口 | 新增内容 |
| --- | --- |
| 视频 → Seedance 2.6；独立 SD2.6 节点 | 国内 Flash、国内 Standard、海外 Global Standard 各含文生、首/尾帧、全能参考，同用参数与请求构建。 |
| 视频 → Magi | `magi-2-per-task`（按次）；支持纯文本或多模态参考，不把参考当首尾帧。原 Magi 模型保留。 |
| 音频 → Stepfun | `stepfun/stepaudio-3-asr-max`：上传一个音频，输出转写文本；仅走 JSON 转写协议。 |
| 音频 → Step Audio TTS | `stepfun/stepaudio-3-tts`：文本输入，7 个音色、0.5–2 倍语速，返回音频。 |
| LLM → 结构化决策 | `zhenzhen/gm-decision-latest`：填写状态和 choice 问题，调用 `/v1/decisions`，输出选择及概率 JSON；不混入聊天模型下拉列表。 |

## 参数差异

- Seedance 2.6：4–30 秒。Flash 720p/1080p，多模态最多 10 图/5 视频/5 音频；Standard 及 Global 多模态最多 30 图/10 视频/10 音频，音视频合计不超过 30 秒。Global 单独支持指定 seed、输出尾帧、自动时长和编辑；续写/编辑须提供源视频，跟随源比例。图生视频必须有首帧、尾帧可选。
- Magi 按次：固定 1080p，4–30 秒，最多 10 图/5 视频/3 音频。无 Seed 和生成音频开关。

## 验证与工作流

- Seedance 2.6 原九款（不含[特价版](portrait-wonder-lowprice.md)）：按用户要求，真实付费提交 **0 次**；对照文档、参考实现、请求体及隔离测试，不将夹具当成实网出片。
- Magi：实网纯文本成功，解码 1920×1080 H.264/AAC，约 4.06 秒。参考素材上传端返回 502，未提交带参考的实网生成，不宣称该路径已实网通过。
- Step Audio：TTS 实网返回并解码为约 2.8 秒 PCM WAV；ASR 对该音频实网转写为 “Hello. This is a short audio test.”。
- GM 决策：实网 HTTP 200，测试退款场景选中 `billing`，概率约 98.9%。
- 140 项回归通过；隔离 Electron（临时库、外部 Provider/CDN 夹具）8 个场景通过，覆盖两个 Seedance 2.6 入口、Global 编辑与尾帧、Magi 文生及参考、Step ASR/TTS、GM 决策。当次验收修复了 Global 尾帧未透传和决策 JSON 未进入主机权威输出事务。
- [25 份可导入工作流](workflows/)：Seedance 2.6 九模型 × 两个入口，加续写/编辑各一；Magi 文生和参考各一；Step 两份、决策一份。导入后按模板提示绑定本地媒体，不含密钥。可用 `node scripts/generate-dec19-media-workflows.cjs` 重建。
