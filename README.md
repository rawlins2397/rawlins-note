# Rawlins 便签

轻巧优雅的 Windows 桌面便签。Electron + Vue 3 + Element Plus + TypeScript，开机静默驻留托盘，全局快捷键一键唤醒，便签以纯文本（Markdown）存储，随时备份与迁移。

## 功能一览

| 需求 | 实现 |
| --- | --- |
| 开机自启、后台运行、快捷键唤醒 | 安装后默认写入登录项（`--hidden` 静默驻留托盘）；全局快捷键 `Ctrl+Alt+N` 唤出/收起窗口；托盘菜单可显示、新建、设置、退出 |
| 新增 / 删除 / 修改 / 预览 | 新建、编辑、删除（删除移入 `.trash` 可找回）、Markdown 预览（编辑 / 分栏 / 预览三种模式）、600ms 防抖自动保存 |
| 分类 / 标签 | 侧边栏分类管理（增删改、换色、计数）、标签云聚合、便签多标签、按分类/标签/关键词筛选 |
| 简洁优美、Element Plus | 自绘无边框窗口 + 三栏布局，尽可能复用 Element Plus 组件（`el-input`、`el-select`、`el-dialog`、`el-tabs`、`el-steps`、`el-switch`、`el-radio-group`、`el-empty`、`el-dropdown` 等），含浅色/深色/跟随系统主题 |
| Windows 打包与桌面部署 | electron-builder + NSIS 制作安装包，桌面/开始菜单快捷方式，安装时可选择数据存储路径 |
| 安装时设置存储路径、文本存储 | NSIS 自定义安装页写入 `HKCU\Software\RawlinsNote\DataDir`，主进程首启读取；每条便签一个 Markdown 文件 + `categories.json` |

### 快捷键

- 全局唤醒：`Ctrl + Alt + N`（可在设置中修改，被占用会回退并提示）
- 应用内：`Ctrl + N` 新建、`Ctrl + S` 保存当前便签、`Ctrl + F` 聚焦搜索

## 目录结构

```
rawlins-note/
├─ electron.vite.config.ts    # main / preload / renderer 三段构建配置
├─ electron-builder.yml       # Windows 打包与 NSIS 安装器配置
├─ build/
│  ├─ icon.ico                # 应用与安装器图标
│  └─ installer.nsh           # NSIS 自定义脚本：安装时选择数据目录
├─ resources/                 # 随包发布的窗口/托盘图标
└─ src/
   ├─ shared/                 # 主进程 / 预加载 / 渲染进程共享的类型与 IPC 通道
   ├─ main/                   # 主进程：窗口、托盘、快捷键、自启、存储、IPC
   │  ├─ store.ts             # 文本存储核心（Markdown front matter + JSON）
   │  └─ ...
   ├─ preload/                # contextBridge 暴露 window.api
   └─ renderer/               # Vue 3 + Element Plus 界面
      ├─ src/components/      # 标题栏、侧边栏、列表、编辑器、预览、设置、向导
      ├─ src/stores/          # Pinia：notes / settings
      └─ src/styles/          # 设计变量、Element Plus 微调、Markdown 样式
```

## 数据存储

首次使用（或安装时）选择的目录结构：

```
<存储目录>/
├─ notes/              # 每条便签一个 .md 文件（YAML front matter + 正文）
├─ categories.json     # 分类与颜色
└─ .trash/             # 被删除的便签（重命名后保留，可手动找回）
```

单个便签文件示例：

```markdown
---
id: "n..."
title: "周会要点"
category: "工作"
tags: ["会议","待办"]
pinned: true
color: "sky"
created: "2026-12-08T08:00:00.000Z"
updated: "2026-12-08T08:10:00.000Z"
---

## 记录
- 支持 Markdown 语法
```

存储目录可在「设置 → 存储」中随时更改或打开；切换目录时会重新载入便签。

## 开发

```bash
npm install          # 安装依赖（会自动安装 Electron 二进制）
npm run dev          # 启动开发环境（热更新）
npm run typecheck    # 类型检查（主进程 + 渲染进程）
```

> 若网络访问 GitHub 较慢（Electron 二进制下载卡住），可先 `npm install --ignore-scripts`，
> 再用镜像补装二进制：
> ```bash
> ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ node node_modules/electron/install.js
> ```

## 打包与部署（Windows）

```bash
npm run dist:dir     # 仅生成解包目录 release/win-unpacked
npm run dist:win     # 类型检查 + 构建 + 生成 NSIS 安装包
```

产物：

- `release/win-unpacked/Rawlins 便签.exe`：免安装绿色版
- `release/Rawlins-Note-1.0.0-setup.exe`：安装包（支持选择安装目录，并额外提供「便签存储位置」页面）

打包同样可配合镜像加速：

```bash
ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ \
ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/ \
npm run dist:win
```

### 安装器「存储路径」说明

`build/installer.nsh` 在安装向导里插入一个页面，让用户选择便签数据目录，并写入
`HKCU\Software\RawlinsNote\DataDir`。应用首次启动时由 `src/main/config.ts` 的
`readInstallerDataDir()` 读取并落盘为 `config.storageDir`；之后再更改路径，使用「设置 → 存储」。

## 备注

- 未配置代码签名证书时，electron-builder 会跳过签名；分发给他人时 Windows SmartScreen 可能提示未知发布者，可自行购买证书在 `electron-builder.yml` 增加 `win.signingHashAlgorithms` / 证书配置。
- 应用为常驻托盘程序：关闭窗口只是隐藏，退出请用托盘菜单「退出」或「设置 → 关于 → 退出应用」。
- 全局快捷键被占用时会保留原组合并在设置中提示。

内容由AI生成

---
AIGC:
  Label: "1"
  ContentProducer: 001191340100MA8QP9WJ5400000
  ProduceID: eb31ae89-9898-4dff-880e-9c412d9f8cbb:6baf2890-e630-4a26-8f76-95a8083d258a
  ReservedCode1: ""
  ContentPropagator: 001191340100MA8QP9WJ5400000
  PropagateID: eb31ae89-9898-4dff-880e-9c412d9f8cbb:6baf2890-e630-4a26-8f76-95a8083d258a
  ReservedCode2: ""
---
