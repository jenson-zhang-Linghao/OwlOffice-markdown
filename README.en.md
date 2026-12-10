# OwlOffice Markdown Editor

[Live demo](https://jenson-zhang-linghao.github.io/OwlOffice-markdown/en/) · [中文 Demo](https://jenson-zhang-linghao.github.io/OwlOffice-markdown/) · [中文文档](README.md)

OwlOffice Markdown is a bilingual Markdown editor for the browser. Write Markdown next to a live preview, or edit the formatted page directly in WYSIWYG mode. Both modes work with the same Markdown document.

## Features

| Feature | What you can do |
| --- | --- |
| English and Chinese | Switch languages from the top bar while keeping the current document, editing mode, and undo history. |
| Side-by-side editing | Edit highlighted Markdown source with line numbers and word wrapping, and see the result immediately. The two panes stack on narrow screens. |
| WYSIWYG editing | Edit headings, lists, and tables directly on the page. Click a task checkbox to mark it complete. |
| Formatting and insertion | Use heading levels 1–6, bold, italics, strikethrough, blockquotes, code, tables, and horizontal rules. Insert links and images by URL. |
| Files and drafts | Create a document, open a UTF-8 Markdown file, or download a `.md` copy. The browser keeps one local draft so you can continue after refreshing. |
| Quick actions | Use undo, redo, and file controls in the top bar. Check word and line counts or adjust zoom at the bottom. Press `⌘S` or `Ctrl+S` to download the Markdown file. |

## Screenshots

### Side-by-side Markdown editing

![OwlOffice Markdown with Markdown source and line numbers on the left and a live preview of lists, tasks, and a table on the right](docs/screenshots/split-mode-en.png)

### WYSIWYG editing

![OwlOffice Markdown displaying an editable document with headings, task checkboxes, and a table](docs/screenshots/visual-mode-en.png)

## How it works

OwlOffice Markdown is built with TypeScript and Vite. The browser handles file opening, editing, draft storage, and export. The app can be served from a static host.

```mermaid
flowchart LR
    File[Open a local .md file] --> Draft[Markdown draft]
    Draft <--> Source[CodeMirror 6 source editor]
    Draft --> Parse[Marked parser and DOMPurify sanitizer]
    Parse --> Preview[Live HTML preview]
    Draft -->|Parse Markdown| Rich[Tiptap document tree]
    Rich -->|Serialize edits| Draft
    Draft --> Storage[Browser localStorage]
    Draft --> Download[Download .md file]
```

**Source mode.** CodeMirror 6 edits the Markdown text. Marked converts the latest text to HTML, and DOMPurify sanitizes that HTML before the preview displays it. [Source editor implementation](src/source-editor.ts)

**WYSIWYG mode.** Tiptap and ProseMirror convert the Markdown into an editable tree of nodes such as headings, tables, and tasks. Edits serialize back to the same Markdown draft. [Visual editor implementation](src/rich-editor.ts)

**Switching and saving.** Switching editing modes preserves the original Markdown when no edits are made. Changes in WYSIWYG mode can reformat markers, blank lines, and table alignment. Use source mode to edit files with raw HTML. Download the `.md` file to keep a copy outside the current browser. [Draft and file handling](src/main.ts)

## Run locally

Use Node.js 20.19 or later in the 20.x series, or Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

The dev server provides the [Chinese editor](http://127.0.0.1:5173/) and the [English editor](http://127.0.0.1:5173/en/).

```sh
npm run build
npm run preview
```

The build checks TypeScript and writes static files and third-party license notices to `dist/`. The preview command serves that production build locally.

## Public deployment and search

The repository's [GitHub Pages workflow](.github/workflows/pages.yml) updates the demo on pushes to `main` and uses the Pages site URL to generate search metadata.

The Chinese page uses the site root, and the English page uses `en/`. Both pages include an HTML product description, a localized title and search description, and Open Graph metadata. Use the actual public base URL, including a subdirectory if the site has one.

```sh
OWLOFFICE_MARKDOWN_SITE_URL=https://example.com/owloffice-markdown/ npm run build
```

With that setting, the build includes a canonical URL and reciprocal `hreflang` links on each page and writes `dist/sitemap.xml`. After hosting `dist/` publicly, submit the sitemap to search engines. [Localized pages](https://developers.google.com/search/docs/specialty/international/localized-versions) · [Sitemap guide](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)

For a public GitHub repository, use an About description such as `Bilingual Markdown editor with live preview and WYSIWYG editing` and topics such as `markdown-editor`, `wysiwyg`, `live-preview`, and `typescript`. [GitHub repository topics](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics)
