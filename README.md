# 墨页 Markdown 编辑器

基于 TypeScript 的浏览器编辑器，使用单排工具栏。

```sh
npm ci
npm run dev
```

开发服务器默认监听 `http://127.0.0.1:5173`。`npm run build` 会执行类型检查，并将可部署的文件和第三方许可声明写入 `dist/`。

- **左右对照**使用 CodeMirror 6 编辑源码，预览区实时渲染 Markdown。源码相关定制位于 `src/source-editor.ts`。
- **所见即所得**使用 Tiptap 编辑 DOM 文档，支持标题、列表、任务、表格、代码、链接和图片。
- **保存为 Markdown**下载 `.md` 文件。页面还会在当前浏览器保存一份草稿。可用 `⌘S` 或 `Ctrl+S` 导出。

只切换模式时会保留原文。在所见即所得模式修改内容后，导出的 Markdown 会按编辑器的规则重新序列化，可能调整分隔符、空行或表格对齐。含原始 HTML 的文档可在源码模式编辑。
