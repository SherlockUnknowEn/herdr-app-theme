# herdr-app-theme
自定义herdr主题

![Herdr 主题预览](./snapshot.png)

## 安装或恢复

基于 Herdr App **0.1.21**。仓库根目录与 `~/.config/herdr-app/` 的目录结构一致，不需要安装脚本。先退出 **Herdr 窗口应用**（不用停止 herdr-core），再执行：

```sh
mkdir -p "$HOME/.config/herdr-app"
rsync -av --exclude='.git/' --exclude='/.gitignore' --exclude='/README.md' \
  --exclude='/snapshot.png' --exclude='.DS_Store' \
  "$HOME/Documents/git_repos/herdr-app-theme/" "$HOME/.config/herdr-app/"
```

重新打开 Herdr，预选布局为 **Agent Board · Left Tabs**。这条命令不会删除目标目录中的其他文件，但会覆盖同名文件；如果要保留目标机器原有的全局快捷键、偏好或模组状态，请先备份它的 `keys.json`、`settings.json` 和 `shared.json`。

## 备份内容

- `layouts/`：两个自定义 Agent Board 布局、预览图，以及 `layouts/.state/` 中对应的栏宽、面板高度等界面状态。
- `mods/`：Agent 看板、Working 实时计时、Done 用时、绿点已读状态处理、两种标签页列表、SSH 自动标题和带遮罩的 pane 标题栏。
- `themes/`：从 Rex 导入的终端配色。
- `keys.json`、`settings.json`：包含 `⌘W` 关闭当前 pane、终端字号和最低对比度等当前设置。
- `shared.json`：只保留选中的布局和安装所需的界面偏好，不包含实际的 Agent 计时、已读记录或工作空间信息。

终端和 SSH 会话、历史记录、窗口坐标及应用自动生成的类型声明不在备份中；使用 Herdr 自带的模块和内置图标，不需要另行复制应用原厂文件。
