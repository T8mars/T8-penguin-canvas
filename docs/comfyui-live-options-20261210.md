# ComfyUI 目标实例实时下拉选项

- 现象：旧画布保存的 `ResolutionSelector.aspect_ratio` 短值 `16:9`，提交至只接受 `16:9 (Widescreen)` 的实例，会返回 HTTP 400 `value_not_in_list`。参考目录的 ComfyUI 0.46.0 源码和[上游实现](https://github.com/Comfy-Org/ComfyUI/blob/master/comfy_extras/nodes_resolution.py)均为长标签。
- 图像节点的 ComfyUI 来源、ComfyUI 应用超市通过 T8 后端按已启用的实例与字段读取 `GET /object_info/{node_class}`。支持旧式枚举元组和新式 `COMBO`；查询失败时明确标示回退，不修改保存的映射、参数或工作流。上传、连线、动态/多选控件保留原流程。
- 提交时独立读取最新定义，按原始类型匹配，只在 `ResolutionSelector.aspect_ratio` 短/长标签唯一等价时转换。未知/有歧义的值不替用户改选，交由 ComfyUI 校验；具体错误会指向参数而非误报缺模型。不自动重交。
- 验证：直接调用本机 ComfyUI 0.46.0 的原生校验器：短值拒绝，长值通过，节点算出 1368×768（1 MP，按 8 对齐）。`tests/comfyuiLiveCombos.test.ts` 使用临时 HTTP 测试服务，覆盖新/旧实例、不可用定义、未知/歧义值、路由与工作流保真；`tests/comfyuiComboSelect.test.ts` 验证生产控件显示。54 项回归通过；用户现场 ComfyUI 与正式安装版未验证，未发布。
