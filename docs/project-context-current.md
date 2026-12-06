# 当前项目上下文

更新：2026-12-07。仅维护当前事实；规则见根 `SKILL.md` 和 `AGENTS.md`。预算80行/8 KiB，历史见专题。

- 默认目录 `E:\PenguinPravite\T8-penguin-canvas`；branch `codex/release-v3.0.8-volcengine-assets-ux`，common dir `.git`。开工以git/worktree门为准；正式源码/Tag固定后记录在发布专题，不移动。
- package `3.6.3` 双平台已发，见[专题](release-v3.6.3.md)；v3.6.2 Tag 与资产冻结。
- 本版现场/安装升级/F8–F10按 `owner-approved-post-release-v3.6.3` 后补；Mac同Tag未公证预览。

## 当前检查点

数据路径迁移v3.2.2已发；实际GiB容量门、离线迁移及原目录保护见[专题](desktop-data-storage.md)。

| 事项 | 当前事实与下一步 |
| --- | --- |
| H3 / GK | [H3 三模型与工作流](h3-comfy-20261129.md)；H3 换角 3 图、GK 编辑 5 图。 |
| 新模型 | [RelayVSR/BEN](relayvsr-ben3.md) 实网通过；[v3.6.2 的 14 模型](dec06-media.md)、[首装](dec02-media-and-first-install-theme.md)和[Niji 8](midjourney-niji8.md)已发布。 |
| G2.6/Krea/Z-image/3D | Meshy文生v3.4.8已发；LowPrice十图实测通过、v3.4.9已发，见[专题](g26-krea-hitem-meshy.md)。 |
| HY/Muse/Flux | 七模型、十一工作流及Motion复验，v3.4.6已发；验证见[专题](preview-muse-flux.md)。 |
| Kling4 | 既有视频Kling新增五模型，v3.4.5已发；六条实网、133回归及临时完整画布通过，见[专题](kling-v4.md)。 |
| 代码动画 | P0已开发；标准/Pro、修订版本/分镜/恢复及四工作流见[验收](motion-video-development.md)。已随v3.4.4双平台发布，现场证据后补。 |
| DSH工具配套 | v3.3.9[工具修复](agent-tools-installed-cli-compat.md)已发布。只读[活动定位](agent-active-context.md)随v3.4.0发布；真人配对/安装现场后补。 |
| 画布保存冲突 | 已随v3.3.6双平台发布：有界合并与冲突确认，两次20主题复查；215回归、隔离画布25项通过。旧确认/加载不回退、目录不复活、医生移动协议修正。CAS不放宽，现场/安装版后补，见[专题](canvas-save-conflict-20261019.md)。 |
| Strata本地LLM | v3.3.5已发；315回归及隔离画布16项通过，冷启503未通过，用户要求服务先不动。其余证据/边界见[专题](strata-llm.md)。 |
| ArtCraft体验增强 | v3.3.4双平台已发；完整App实链、28主题和142项验证通过，功能与搁置项见[专题](artcraft-canvas-ux.md)。 |
| 节点清晰度 / 平价香蕉低价 / 豆包 | v3.3.4已发布；实网8/8解码、14主题672组样式/控件及相关回归通过。安装版/用户GPU未验，模型与工作流见[专题](nb-lowprice-doubao.md)。 |
| Moss / Mai / Topaz | [Moss JC](moss-image.md) 2K 实网出图、工作流已保存；旧 Moss 不变。[Mai](mai-image.md)/[Topaz](topaz-video-upscale.md)已发布。 |
| 平价香蕉2.1 / Flux / Vidu Q4 | v3.3.1已发布；八条实网解码、159回归，见[专题](nb21-flux-viduq4.md)，安装/UI边界保留。 |
| 自动更新退出 | 停探测/新请求补修随v3.4.1双平台发布；51回归/发布门、两项原生组合与正式包随机端口三场通过。用户现场自动升级后补；旧手动恢复及隔离缺口见[专题](auto-update-close-hold-20261021.md)。 |
| 启动诊断/修复 | v3.2.8/3.2.9已发布；同次校验、候选线程、旧名补回通过限定回归，现场未验。细项见[修复](startup-history-fix-20261008.md)及[诊断](startup-diagnostics.md)。 |
| 工坊香蕉2.1 | 已随v3.2.6双平台发布，仅新增模型，旧默认/参数不变；真实文生图与图生图通过。见[专题](nano-banana21-workshop.md)。 |
| RH 媒体误判 | 已随v3.2.6双平台发布：媒体保留上传；专项18/18、相邻40/40通过。两个应用真实元数据确认误判，一个真实素材上传/任务/结果完整解码成功；安装版未复验。见[专题](rh-media-field-validation-20261007.md)。 |
| 画布归档/新建默认来源 | v3.2.5双平台已发布：schema33、大管理窗、归档只读/恢复与权威写入门；默认来源仅初始化空白image/edit/video，不改旧节点。功能/持久化/保真/处理器专项通过；端到端UI未验。见[专题](canvas-archive-media-defaults.md)。 |
| Seedream Flash | 已随v3.2.4双平台发布；国内/海外六路径、六份工作流，Pro默认不变。六任务成功、13结果完整解码；263项回归及同步门通过，见[专题](seedream-v5-flash.md)。 |
| GitHub PR / Issues | 11/21复查0 PR/6开放，无报告者新回复；RH、本地化及Creator修复在v3.5.4保留。Mac、性能、英文验收缺口继续开放，见[专题](github-issues-20261121.md)。 |
| 文档轻量化 | 原文逐字节归档、按需查询；证据见`local-private/context-maintenance/verification.json`。 |
| 生成历史 | 当前支持范围已随 v3.1.6 发布；19个完整客户端场景/25项、React UI 13项、限定回归56/56通过，通过进程正常退出/强制0/残留0。完整状态与剩余范围见[验收清单](generation-history-acceptance-status.md)及[证据索引](generation-history-acceptance-20260912.md)。 |
| Provider 超时策略 | 已随 v3.1.7 发布：移除媒体生成通用代理 90 秒边界，并覆盖扩展适配器、工具箱自定义轮询、导演分镜与崩溃恢复；媒体全链路最低 15 分钟，LLM 默认且最长 3 分钟，连接探测/重试间隔不变。详情用 `feature providerTimeoutPolicy20260913` 查询。 |
| TUN/代理与日志 | 已随v3.1.8发布：受信Provider域名交给系统网络，不预判Fake-IP；字面量内网/本地域名仍拒绝，普通URL策略不变。日志14天脱敏恢复；34/34及双平台包通过，用户TUN/安装版待验。详见 `feature tunIpv6AndTerminalLogRecovery20260913`。 |
| 右键/Agnes | v3.4.3已发布：菜单72组合及滚轮/末项点击通过；视频2.0移除、2.5/Flash新协议。实网均503队列满，无成功出片；见[专题](quick-add-agnes25-fix.md)。 |
| schema32 画布恢复 | 已随 v3.2.1 发布：同库旧 canonical backup/代次不一致可生成十分钟一次性恢复方案，用户在只读界面确认后恢复并保留故障证据；UUID/校验/方案任一不匹配继续阻断，ACK 只前进不回退。专项、相邻矩阵与真实 HTTP 确认 47/47；真实用户旧库证据待补。详见 `feature schema32ExplicitRecovery20260928`。 |
| Qwen 2.1 / Animate | v3.2.0已发布，三实网任务成功；Animate已下载，Qwen下载TLS中断且未重交，见[专题](qwen21-animate-motion-transfer.md)。 |
| 工坊 Suno V6 | 三版本已随 v3.1.6 发布且有出音证据；wild请求 `chirp-hawk-wild` 实际返回 `chirp-hawk`，身份需渠道确认。保留旧模型/默认与独立平价协议，不再自动付费重试。用 `feature sunoWorkshopV620260912` 查完整记录。 |
| 平价小屋 Suno V6 | 三项动作、34项目录、双语UI和4份无密钥工作流已随 v3.1.6 发布。真实API三动作各有成功案例；失败的纯测试音模型案例明确记录且未冒认。详见[专题与证据](seedance-nz-suno-v6-actions.md)。 |
| Creator 技能市场 | 首期基础能力已随 v3.1.6 发布；真实模型作品、质量盲评、新手试点、生态治理和完整整体验收仍未完成。用 `feature creatorSkillMarket20260910` 查询。 |
| 外部验收 | F8–F10、真实设备与用户环境仍按原约束未完成。临时夹具不替代外部证据。 |

## 按需取上下文

```powershell
node scripts/read-project-context.cjs find history
node scripts/read-project-context.cjs feature generationHistoryRecovery20260910 status
node scripts/read-project-context.cjs feature sunoWorkshopV620260912
node scripts/read-project-context.cjs roadmap 生成历史
node scripts/read-project-context.cjs find 打包
```

工具只读取项目文档；默认输出有限页，显示总行数与后续页命令。需要详细规则时继续翻页，禁止将截断页面当全文已读。完整 features 仍是原路径原结构，无需改现有消费者。
