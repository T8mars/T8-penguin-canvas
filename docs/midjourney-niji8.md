# 平价小屋 Midjourney · Niji 8

开发验证：2026-12-03；已随 [v3.6.1](release-v3.6.1.md) 发布。入口：图像 → 贞贞的平价AI小屋 → MJ → Imagine / Edits → 高级参数。根据[平价小屋 API 文档](https://api.seedance.nz/docs/llms.txt)核对协议；ComfyUI_Seedance 的 `MidjourneyMultiAction` 与 `submit_midjourney_action` 仍沿用同一套提交和原任务查询接口，其本地副本不含 Niji 8 枚举，仅作路由参考。

- 可选 `Niji 8`，也可仅打开 Niji 并保持版本「自动」；画布请求会显式补 `version: "niji 8"`，不会依赖上游的 Niji 7 默认。显式旧版本不被替换；支持 `niji: true` 配 `version: "8"` 和提示词 `--niji 8`。不打开 Niji 时普通 MJ 的自动默认、老站渠道不变。
- Niji 8 不发送不兼容请求：Quality、Cref/CW、Dref/DW 和 Stop 在上传前报错，IW 限 0–2，HD 与 Draft 不可同开；Niji 8 Edits 不使用 Draft。错误不会把参数静默改成别的值。
- 平价小屋 MJ 的 RunIntent、凭据预检与前端一致。Imagine/Edits 恢复只查询原任务 ID，不重交付费请求。
- [仅开启 Niji（默认 8）](workflows/midjourney-niji8-default.json) · [明确选择 Niji 8](workflows/midjourney-niji8-explicit.json)。两份均经画布导入转换；不包含凭据、任务 ID 或产物 URL。

## 验证边界

实网走「仅开启 Niji」：提交和原任务查询均 HTTP 200，返回 `prompt_en` 含 `--niji 8`。一张 2048×2048 拼图、四张 1024×1024 子图均下载并完整解码；一条额外链接在复查原任务时仍返回 HTTP 403。全程只有一次生成 POST。显式版本、Edits、HD、Draft 与兼容校验均为本地合同测试，未额外付费生成。报告在 `local-private/niji8/`。
