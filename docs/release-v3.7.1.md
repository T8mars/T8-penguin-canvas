# v3.7.1 · Seedance 2.6 与平价小屋媒体更新

- [视频、音频与决策](dec19-media.md)：视频节点和独立 SD2.6 共享九款 Flash、Standard、Global Standard；另含 Magi 按次、Step Audio 转写与语音合成、LLM 结构化决策。共 25 份示例。
- [人像与放大、视频特价版](portrait-wonder-lowprice.md)：图像节点增加 Moss Portrait 和顶级图像放大 Wonder 3.5；视频节点的 Seedance 2.6 菜单另含特价版，支持文生和多模态参考，不作为首尾帧使用。共 4 份示例。
- [工作流目录](workflows/)；示例不含凭据，带上传节点的示例需自行选择素材。未重新付费测试原九款，特价版出片及 Magi 参考路径的实网验证范围见上文。
- 现场安装、跨设备与 F8–F10 证据后补，不计为已验。Apple Silicon 仅提供 ad-hoc 签名、未经公证的技术预览。

## 发布与验证

- [GitHub Release](https://github.com/T8mars/T8-penguin-canvas/releases/tag/v3.7.1)；源码 [Tag v3.7.1](https://github.com/T8mars/T8-penguin-canvas/commit/61d0f77918ae93b546a3173e4cb1f1ccb7fa9022)。v3.7.0 的 Tag 与原有六项资产未变。
- 194 项定向测试及 12 项 Electron 原生测试通过。Windows x64 NSIS 正式构建一次；解包应用的加密后端、86 节点、16 个新增模型与动作、临时库备份重开、随机端口与关闭存储已检查。
- Windows 安装包、blockmap、latest.yml 已完整回下载并对照构建摘要，公开更新入口指向 3.7.1。未在用户设备上执行覆盖安装。
- Apple Silicon 预览已发布；DMG、ZIP 与 latest-mac.yml 已回下载核验。仅 ad-hoc 签名，未经公证。[构建记录](https://github.com/T8mars/T8-penguin-canvas/actions/runs/50548701049)
