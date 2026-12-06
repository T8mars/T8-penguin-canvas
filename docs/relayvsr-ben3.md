# 2026-12-07 · RelayVSR ×2 与 BEN3

渠道：贞贞的平价 AI 小屋。RelayVSR 在现有**视频**节点，BEN 在现有**图像**节点；不增加新节点、不修改旧模型默认项。比对了本地 ComfyUI_Seedance 的共享上传、提交及轮询客户端；两个型号的专用字段以官方文档为准。

| 模型类型 | 接口及规则 | 实网验证 |
| --- | --- | --- |
| **RelayVSR** `comfyui-relayvsr-x2` | [官方合同](https://api.seedance.nz/docs/comfyui-relayvsr-x2.md)：只接一段 MP4/MOV，`metadata.video_url` 加可选数字 `detail`（0.50–1.00，默认 0.75）；不发提示词。按文档预检长边、帧率与时长上限。 | 640×360 输入分别以默认档与 0.90 成功输出 1280×720；另以 854×480 输入成功输出 1708×960。三段输出均为 3 秒／24 fps／HEVC 10 位，有音轨。 |
| **BEN** `comfyui-ben3-background-removal` | [官方合同](https://api.seedance.nz/docs/comfyui-ben3-background-removal.md)：只接一张图，走图像生成接口，出站仅 `model` 和 `images`，返回透明 PNG。画布输入和输出均为图像。 | 512×512 输入返回同尺寸 PNG，完整解码并确认存在非不透明像素。 |

独立 Electron 夹具通过真实渠道完成四次提交、原任务查询、本地安全落盘和媒体解码。首次 RelayVSR 另有一条 854×480／6 秒／0.75 请求返回 HTTP 400 且未取得任务 ID，未确认原因；后续成功使用不同的样本，其中包括新的 854×480／3 秒样本。未做完整画布 UI、安装版测试，未打包或发布。

工作流：[RelayVSR](workflows/comfyui-relayvsr-x2.json) · [BEN](workflows/comfyui-ben3-background-removal.json)。导入后更换为自己的输入素材；文件不含凭据、远程签名链接或任务 ID。专项测试：[后端](../tests/relayBen.test.cjs) · [前端](../tests/relayBenFrontend.test.ts)。
