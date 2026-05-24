# GemLingo 项目规则

## 记忆管理
- 每次对话结束前（用户说再见、结束、保存等），主动将本次对话的重要进展、决策、遇到的问题保存到 memory 文件中
- 更新 memory/project_gemlingo.md 中的已完成/待完成功能列表
- 对话开始时先读取 memory 了解上次进度

## 项目信息
- 语言：用中文与用户沟通
- 技术栈：React Native 0.85.1 + LiteRT-LM + Gemma 4 + @pocketpalai/llama.rn
- 目标平台：Android（主）、iOS（后续）
- 双引擎架构：LiteRT (Gemma) + llama.cpp (Hy-MT GGUF)

## 当前待解决问题

### 1. Hy-MT 模型加载失败 (load failed)
- 现象：选择 Hy-MT GGUF 模型后点击 Use，提示 load failed
- 可能原因：
  - llamaService.ts 中 initLlama 参数不匹配（n_ctx、n_gpu_layers 等）
  - 模型文件路径传递有误
  - llama.rn 原生模块未正确链接或初始化
- 需要排查 loadLlamaModel() 的具体错误信息

### 2. 模型管理页面 - 加载失败时显示 Retry 按钮
- 需求：当模型加载失败时，在原来 Use 按钮的位置显示 Retry 按钮
- 不要自动重试，让用户手动点击 Retry
- 涉及文件：src/screens/ModelManagementScreen.tsx

### 3. 加载失败 Toast 需要显示更多错误信息
- 需求：Toast 弹出时应包含具体的错误原因（而不是只显示 "load failed"）
- 将底层 error.message 传递到 UI 层展示
- 涉及文件：translationService.ts → 调用方 → Toast 组件
