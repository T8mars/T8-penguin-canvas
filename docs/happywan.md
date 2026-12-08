# HappyWan 视频模型

在既有「视频」节点 选择 **贞贞的平价 AI 小屋 → HappyWan**，再选 Standard / Prime、国内 / 海外和生成方式。各 SKU 保持独立的官方模型 ID；现有节点不会自动切换模型。

| 模式 | 输入及行为 |
| --- | --- |
| 文生（T2V） | 必须填写提示词，不接收图、视频或音频。 |
| 图生（I2V） | 提示词及 1–2 张图，按画布素材顺序使用首帧和可选尾帧。单图上限 30 MB。 |
| 参考生（R2V） | 提示词及至少一种素材；最多 50 张图、10 段 MP4/MOV、10 段 WAV/MP3。视频 24–60 fps，每段视频或音频 2–45 秒，各类合计不超过 45 秒。音频单段不超过 15 MB。 |
| 编辑（R2V） | 编辑第一个参考视频，必须有视频，比例自适应，时长跟随源片。 |
| 延长（Prime R2V） | 必须有视频，比例自适应，只返回新增片段。Standard 不支持。 |

全部模式要求提示词，最多 20,000 字符。分辨率 480p / 720p / 1080p，默认 720p。时长 2–45 秒，默认 5 秒；Prime 可选择自动时长，Standard 仅编辑随源片。可开关生成音频，不发送未文档化的 Seed 或水印开关。

视频参考单文件最多 100 MB；渠道通用上传最多 50 MB，因此 50–100 MB 请使用可公开访问的原始 MP4/MOV 直链。素材按上游和本地顺序发送，超限不会静默截断。中断后查询原任务，不重复提交生成。[官方 API 文档](https://api.seedance.nz/docs/llms.txt)

## 可导入工作流

导入后在 Upload 节点放入自己的素材，并在设置中填写平价小屋 Key。18 个 JSON 都不保存 Key、任务 ID 或产物链接。

| 范围 | 文生 | 首尾帧 | 混合参考 | 编辑 | 延长 |
| --- | --- | --- | --- | --- | --- |
| 国内 Standard | [T2V](workflows/happywan-standard-t2v.json) | [I2V](workflows/happywan-standard-i2v.json) | [R2V](workflows/happywan-standard-r2v.json) | [Edit](workflows/happywan-standard-r2v-edit.json) | — |
| 国内 Prime | [T2V](workflows/happywan-prime-t2v.json) | [I2V](workflows/happywan-prime-i2v.json) | [R2V](workflows/happywan-prime-r2v.json) | [Edit](workflows/happywan-prime-r2v-edit.json) | [Extend](workflows/happywan-prime-r2v-extend.json) |
| 海外 Standard | [T2V](workflows/happywan-global-standard-t2v.json) | [I2V](workflows/happywan-global-standard-i2v.json) | [R2V](workflows/happywan-global-standard-r2v.json) | [Edit](workflows/happywan-global-standard-r2v-edit.json) | — |
| 海外 Prime | [T2V](workflows/happywan-global-prime-t2v.json) | [I2V](workflows/happywan-global-prime-i2v.json) | [R2V](workflows/happywan-global-prime-r2v.json) | [Edit](workflows/happywan-global-prime-r2v-edit.json) | [Extend](workflows/happywan-global-prime-r2v-extend.json) |

## 验证边界

12 个模型的目录、官方参数、素材端口、原任务恢复和工作流映射使用本地回归验证。实网使用最短样例，不对相同协议的每个规格重复发任务；编辑、延长和全部边界用本地测试验证，不视为出片实测。运行证据不进入工作流。


### 实测（2026-12-09）

| 上游模型 | 输入 | MP4 验证 |
| --- | --- | --- |
| `happywan-global-standard-t2v` | 文生，关闭音频 | 693,011 字节；854×480，50 帧，约 2.08 秒；无音轨。 |
| `happywan-global-prime-i2v` | 两张首尾帧，关闭音频 | 358,676 字节；854×480，49 帧，约 2.04 秒；无音轨。 |
| `happywan-prime-r2v` | 一图、一视频、一音频 | 528,649 字节；854×480，49 帧，约 2.04 秒；有 AAC 音轨。 |

三条均通过真实生产适配器完成提交、原任务查询、共享远程下载及 FFmpeg 完整解码。另一次国内 Standard 文生已被渠道受理；会话中断时仍在运行，未保留可继续查询的任务句柄，**不计成功，也没有重交该任务**。

隔离真实 Electron 画布使用临时数据库和确定性上游夹具，实际通过文生、首尾帧、混合参考、编辑和延长五条链路；5 次提交、5 次查询和 5 次结果落盘，重载保留模型。该测试不冒充编辑和延长实网出片或正式安装版验证。专项本地回归与原生运行授权测试也通过。
