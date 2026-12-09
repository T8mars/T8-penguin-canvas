# 工坊 Nano Banana 3

2026-12-09，开发完成，未打包或发布。通用「图像」节点 → 高级来源「贞贞的AI工坊」→ 模型类型「香蕉3」。只新增此组，不切换已有节点、新节点默认渠道或平价小屋目录。

| 具体模型 | 固定档位 | 文生图实测 |
| --- | --- | --- |
| `gemini-nano-banana-3` | 1K | PNG 1024×1024 |
| `gemini-nano-banana-3-2k` | 2K | PNG 2048×2048 |
| `gemini-nano-banana-3-4k` | 4K | PNG 4096×4096 |
| `gemini-nano-banana-3-8k` | 8K | PNG 8192×8192 |

无参考图使用 [Generations 文档](https://gpt-best.apifox.cn/api-546404405)，发送精确模型 ID 与档位。有参考图使用 [Gemini 原生文档](https://gpt-best.apifox.cn/api-546473619)的基础模型端点，按 [ComfyUI 工坊节点](https://github.com/T8mars/Comfyui-zhenzhen/blob/main/nano_banana_3_workshop_nodes.py) 用 `generationConfig.imageConfig.imageSize` 指定档位。最多 14 张有序参考图；缺图、超额或不支持格式不提交，不自动重发付费 POST。远端完成图沿用共享校验和本地落盘。

实网走项目 Electron Node 后端生产图像路由，四档文生图及 8K 双参考编辑均 HTTP 200、同步完成、原图落盘且完整解码；8K 编辑实际为 8192×8192 JPEG。未逐一实测其余三个档位的编辑、所有比例或 14 图上限。离线测试覆盖精确协议、忽略思考图与不可信文本 URL、大于 2 MiB 的原生图像响应、超限及旧香蕉协议。完整隔离 Electron UI 首次被临时盘空间门拒绝，改用空间足够的盘后被 CPU 资源门拒绝；未绕过资源门，不算 UI 验收。
