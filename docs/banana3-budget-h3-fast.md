# 平价小屋：香蕉3标准版、低价版、分层与 H3 快速换角

**透明背景（PNG）**：在「图像 → 贞贞的平价AI小屋 → 香蕉3」选择标准版 `zhenzhen-image-nb-3` 或低价版 `zhenzhen-image-nb-3-lowprice`，勾选后文生图与参考图编辑均发送顶层 `background: "transparent"`，不发送 `output_format`。下载时检查实际透明像素，原样保存 PNG；若返回不透明图片，提示核查任务，不自动重新生成。默认关闭，旧低价版请求不变。两款图层拆分和工坊版不使用该开关。

标准版默认 1:1，不支持 auto，提示词最多 10000 字符；低价版保留 auto，最多 5000 字符，每张参考图不超过 10 MB。两款均支持 1K、2K、4K、8K 和最多 14 张参考图。[接口说明](https://api.seedance.nz/docs/nano-banana-3.txt)

2026-12-10。沿用「贞贞的平价AI小屋」凭据与异步任务查询，未改原有工坊版香蕉3、默认渠道或已保存节点。

- **视频 → MiniMax H3 Lowprice → `minimax-h3-comfyui-charswap-fast-token`**：单人参考图一张、单人源 MP4 一段；5–15 秒且不能超过源视频。比例跟随源视频，协议只允许 768p 选项（本适配按参考实现省略该字段）；不发送提示词、参考音频、帧数或种子。
- **图像 → 香蕉3 → `zhenzhen-image-nb-3-lowprice`**：文生图／参考图编辑，最多 14 张有序参考图；可选 1K、2K、4K、8K。
- **图像 → 香蕉3 → `zhenzhen-image-nb-3-layer-decomposition`**：一张源图，按序返回 3–6 张等尺寸 PNG；第 1 张为背景，其余为透明前景。支持设置图层数或逐层描述，尺寸 1K、2K、4K。

协议：[官方 API](https://api.seedance.nz/docs/llms.txt)；[ComfyUI 参考实现](https://github.com/T8mars/ComfyUI_Seedance/blob/5662e97204f6ddd7d6d055b18c21094333498f68/core/dec09_models.py)。

工作流：[H3 快速换角](workflows/minimax-h3-comfyui-charswap-fast-token.json) · [低价版文生图](workflows/zhenzhen-image-nb-3-lowprice-text.json) · [低价版参考图编辑](workflows/zhenzhen-image-nb-3-lowprice-edit.json) · [图层拆分](workflows/zhenzhen-image-nb-3-layer-decomposition.json)。均不含 Key、真实任务 ID、签名 URL 或用户素材。

实网：低价版文生图得到并解码 1024×1024 PNG；分层得到并解码四张 1024×1024 PNG（三张前景含透明像素）；快速换角得到并完整解码 5.17 秒 MP4。换角原件实测编码 HEVC Main 10、实际 1984×2176，不把文档的选项当作实测输出分辨率。低价版编辑与按描述的三层拆分上游均返回成功；首次验证脚本将下载结果对象当成路径，未保留本地产物，不重复提交相同参数。完整 Electron UI／安装版未验收。
