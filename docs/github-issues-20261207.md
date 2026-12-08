# GitHub PR / Issues 复查 · 2026-12-07

通过 GitHub 实时核对 `T8mars/T8-penguin-canvas`：**0 个开放 PR、7 个开放 Issue**。最新正式版仍为 [v3.6.4](https://github.com/T8mars/T8-penguin-canvas/releases/tag/v3.6.4)；本轮在默认开发目录修复，未升级版本、打包、推送、发评论或关闭 Issue。

| Issue | 结果 |
| --- | --- |
| [#34 画布加载和报错](https://github.com/T8mars/T8-penguin-canvas/issues/34) | 截图明确显示 schema 33 高于程序支持的 32，是既有防降级保护，不是数据库损坏的证据。已修复目录与单画布错误卡片只有重试、未给升级路径的问题；补中英文提示、官方发布链接及[排障指南](troubleshooting.md)。尚未确认为何对方启动了只支持 schema32 的程序，或其余节点报错的具体原因。 |
| [#33 Creator 结果同步](https://github.com/T8mars/T8-penguin-canvas/issues/33)、[#31 本地化启动](https://github.com/T8mars/T8-penguin-canvas/issues/31)、[#30 RH 选项](https://github.com/T8mars/T8-penguin-canvas/issues/30) | 既有修复已发布，相邻回归通过；无报告者新反馈，等现场确认，不重复实现。 |
| [#29 macOS Creator](https://github.com/T8mars/T8-penguin-canvas/issues/29) | 已有事件值同步捕获修复；尚无定制 Mac 包的脱敏堆栈或受影响机复验，不能认定曾报告的全部异常都已解决。 |
| [#24 性能](https://github.com/T8mars/T8-penguin-canvas/issues/24)、[#25 英文](https://github.com/T8mars/T8-penguin-canvas/issues/25) | 保留已有优化和英文支持；仍缺真实性能和双平台装机/英文交互验收，未关闭。详见[上一轮复查](github-issues-20261121.md)。 |

## 实际验证及边界

- `mapCanvasMutationError` 只对 `project_database_schema_too_new` 保留 409 并公开经校验的版本号。不变更数据库格式、容量门或保护机制；旧后端只有稳定错误码时显示无数字的升级指引。相关 UI 不提供重试或备份覆盖，其他错误流程不变。
- Node/tsx 前端和相邻回归 35/35；Electron 原生模块回归整批 69/70。批内唯一失败是目录分页夹具的一次数据库确认写入错误；随后同输入单测在未改进程代码和修改后的代码各通过一次，未确认该偶发原因，未更改数据库逻辑。
- 中间批次保留失败证据：初次 C 盘剩余空间不足触发保护，随后将测试临时目录移到空间足够的 G 盘；旧 Electron TS loader 不支持无后缀目录 import 的测试改用项目 tsx。另修正两条既有测试：目录回归校验当前的请求代次保护，启动诊断的独立类型测试补实际 Vite 类型声明。
- 冻结的 v3.2.4 实际打开新建临时 schema33 库时仍拒绝；库与水位文件的原始字节及修改时间均未变。没有读取真实或留存画布数据库，也未运行付费 Provider、安装版或受影响用户现场。
- 本地 GitHub 公开快照、测试和可重放修改/回滚证据存放于 `G:/CodexHome/verification/t8-github-issues-20261207`。
