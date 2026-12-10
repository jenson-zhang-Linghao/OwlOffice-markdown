# OwlOffice Markdown｜在线编辑器

[在线 Demo](https://jenson-zhang-linghao.github.io/OwlOffice-markdown/) · [English demo](https://jenson-zhang-linghao.github.io/OwlOffice-markdown/en/) · [English documentation](README.en.md)

OwlOffice Markdown 是一款中英文双语浏览器 Markdown 编辑器。可以对照实时预览编写源码，也可以在所见即所得（WYSIWYG）模式中直接编辑排版后的文档。两种模式共用同一份 Markdown，适合写项目文档、会议纪要和日常笔记。

## 产品功能

| 功能 | 使用方式 |
| --- | --- |
| 中英文界面 | 点击左上角的 **English** 或 **中文** 即可切换。语言切换会保留当前文档、编辑模式和撤销记录。 |
| 左右对照 | 在源码区编写 Markdown，查看实时预览。源码区支持语法高亮、行号和自动换行。窄屏上两栏改为上下排列。 |
| 所见即所得 | 在页面中直接编辑标题、列表、任务和表格。任务列表可以直接勾选。 |
| 排版和插入 | 工具栏支持正文及 1–6 级标题、粗体、斜体、删除线、引用、代码、表格、分隔线，以及通过网址插入链接和图片。 |
| 文件和草稿 | 支持新建、打开 UTF-8 Markdown 文件和下载 `.md`。当前浏览器会保存一份草稿，刷新页面后可继续编辑。 |
| 快捷操作 | 顶栏提供撤销、重做和文件操作，底部可查看字数、行数并调整缩放。按 `⌘S` 或 `Ctrl+S` 可下载 Markdown。 |

## 产品截图

### 左右对照

![OwlOffice Markdown 左右对照界面，左侧显示带行号的 Markdown 源码，右侧显示标题、列表、任务和表格的实时预览](docs/screenshots/split-mode.png)

### 所见即所得

![OwlOffice Markdown 所见即所得界面，工具栏下方是一张可以直接编辑的文档页面](docs/screenshots/visual-mode.png)

## 工作原理

应用使用 TypeScript 和 Vite 构建。打开文件、编辑、草稿保存与导出都由浏览器处理，部署时可以直接托管静态文件。

```mermaid
flowchart LR
    File[打开本地 .md 文件] --> Draft[Markdown 草稿]
    Draft <--> Source[CodeMirror 6 源码编辑]
    Draft --> Preview[Marked 解析与 DOMPurify 清理]
    Preview --> HTML[HTML 实时预览]
    Draft -->|解析 Markdown| Rich[Tiptap 文档树]
    Rich -->|修改后序列化| Draft
    Draft --> Storage[浏览器 localStorage]
    Draft --> Download[下载 .md 文件]
```

**源码模式。** CodeMirror 6 编辑 Markdown 文本。文本更新后，Marked 将其解析为 HTML，DOMPurify 清理生成的 HTML，然后预览区更新。语法高亮和源码排版命令位于 [src/source-editor.ts](src/source-editor.ts)。

**所见即所得。** Tiptap 基于 ProseMirror 把 Markdown 解析成文档树，标题、表格和任务项分别对应可编辑的节点。编辑后，文档树序列化回 Markdown，并更新同一份草稿。相关配置位于 [src/rich-editor.ts](src/rich-editor.ts)。

**模式切换与保存。** 单纯切换模式时会保留原文。所见即所得模式修改内容后，生成的 Markdown 可能调整分隔符、空行和表格对齐。含原始 HTML 的文档可在源码模式中继续编辑。草稿只保存在当前浏览器，需要携带或分享时可下载 `.md`。模式切换、草稿和文件操作位于 [src/main.ts](src/main.ts)。

## 本地运行

需要 Node.js 20.19 或以上的 20.x 版本，或 Node.js 22.12 及以上版本。

```sh
npm ci
npm run dev
```

开发服务器的默认入口是 [中文版](http://127.0.0.1:5173/)和[英文版](http://127.0.0.1:5173/en/)。

```sh
npm run build
npm run preview
```

构建会执行 TypeScript 类型检查，并将静态文件和第三方许可声明写入 `dist/`。`npm run preview` 可在本地查看生产构建。

## 公开部署与检索

本仓库的 [GitHub Pages 部署工作流](.github/workflows/pages.yml)会在 `main` 分支推送后更新 Demo，并用 Pages 提供的正式网址生成检索元数据。

中文入口位于站点根路径，英文入口位于 `en/`。两页都包含静态可读的产品简介、各自的标题、搜索描述和社交分享元数据。部署时使用实际公开网址，包含子路径（如有）。

```sh
OWLOFFICE_MARKDOWN_SITE_URL=https://example.com/owloffice-markdown/ npm run build
```

将示例网址替换为真实网址。配置后，构建会生成两种语言各自的规范网址（`canonical`）、互相指向的语言链接（`hreflang`）和 `dist/sitemap.xml`。公开托管 `dist/` 后，可将站点地图提交到搜索引擎。 [Google 的双语页面指南](https://developers.google.com/search/docs/specialty/international/localized-versions) · [站点地图指南](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)

若创建公开 GitHub 仓库，可在 About 填写 `Bilingual Markdown editor with live preview and WYSIWYG editing`，并添加 `markdown-editor`、`wysiwyg`、`live-preview`、`typescript` 等主题。 [GitHub 仓库主题指南](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics)
