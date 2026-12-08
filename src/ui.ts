import {
  Bold, Check, ChevronDown, Code, CodeXml, Columns2, Download, Eye,
  FilePlus2, FileText, FolderOpen, Hash, Image, Italic, Link2, List, ListOrdered,
  ListTodo, Minus, PenLine, Plus, Quote, Redo2, Strikethrough,
  Table2, Undo2, WrapText, X,
} from 'lucide-static'
import { headingLevels } from './headings'

const icons = {
  Bold, Check, ChevronDown, Code, CodeXml, Columns2, Download, Eye,
  FilePlus2, FileText, FolderOpen, Hash, Image, Italic, Link2, List, ListOrdered,
  ListTodo, Minus, PenLine, Plus, Quote, Redo2, Strikethrough,
  Table2, Undo2, WrapText, X,
}

export type Mode = 'split' | 'rich'

type Tool = {
  action: string
  label: string
  icon: keyof typeof icons
  text?: boolean
  pressed?: boolean
  className?: string
}

function icon(name: keyof typeof icons) {
  return icons[name].replace('<svg ', '<svg aria-hidden="true" focusable="false" ')
}

function button({ action, label, icon: name, text, pressed, className = '' }: Tool) {
  return `<button type="button" class="tool ${className}" data-action="${action}"
    aria-label="${label}" title="${label}"${pressed === undefined ? '' : ` aria-pressed="${pressed}"`}>
    ${icon(name)}${text ? `<span>${label}</span>` : ''}</button>`
}

const history = [
  { action: 'undo', label: '撤销', icon: 'Undo2' },
  { action: 'redo', label: '重做', icon: 'Redo2' },
] satisfies Tool[]

const formats = [
  { action: 'bold', label: '粗体', icon: 'Bold' },
  { action: 'italic', label: '斜体', icon: 'Italic' },
  { action: 'strike', label: '删除线', icon: 'Strikethrough' },
  { action: 'code', label: '行内代码', icon: 'Code' },
  { action: 'bullet', label: '项目符号', icon: 'List' },
  { action: 'ordered', label: '编号列表', icon: 'ListOrdered' },
  { action: 'task', label: '任务列表', icon: 'ListTodo' },
  { action: 'quote', label: '引用', icon: 'Quote' },
] satisfies Tool[]

const insertTools = [
  { action: 'link', label: '链接', icon: 'Link2' },
  { action: 'image', label: '图片', icon: 'Image' },
  { action: 'table', label: '表格', icon: 'Table2' },
  { action: 'codeblock', label: '代码块', icon: 'CodeXml' },
  { action: 'rule', label: '分隔线', icon: 'Minus' },
] satisfies Tool[]

export function renderShell() {
  return `
  <header class="app-header">
    <div class="brand">
      <span class="brand-mark">${icon('FileText')}</span>
      <span>墨页</span>
    </div>
    <div class="document-title">
      <input id="filename" type="text" aria-label="文件名称" spellcheck="false" maxlength="150" />
      <span class="file-extension">.md</span>
    </div>
    <div class="quick-actions" role="group" aria-label="快捷操作">
      <div class="quick-history">${history.map(button).join('')}</div>
      ${button({ action: 'new', label: '新建文档', icon: 'FilePlus2' })}
      ${button({ action: 'open', label: '打开文件', icon: 'FolderOpen' })}
      ${button({ action: 'save', label: '保存为 Markdown', icon: 'Download', className: 'save-button' })}
    </div>
    <input id="file-input" type="file" accept=".md,.markdown,.mkd,.txt,text/markdown,text/plain" hidden />
  </header>

  <section class="ribbon" aria-label="工具栏">
    <div class="mode-switch" role="group" aria-label="编辑模式">
      <button type="button" data-mode="split" aria-pressed="true">${icon('Columns2')}<span>左右对照</span></button>
      <button type="button" data-mode="rich" aria-pressed="false">${icon('PenLine')}<span>所见即所得</span></button>
    </div>
    ${formats.map(tool => button({ ...tool, pressed: false })).join('')}
    <div class="style-picker">
      <select id="paragraph-style" aria-label="段落样式" title="段落样式">
        <option value="" disabled hidden>段落样式</option>
        <option value="paragraph">正文</option>
        ${headingLevels.map(level => `<option value="heading${level}">标题 ${level}</option>`).join('')}
      </select>
      ${icon('ChevronDown')}
    </div>
    ${insertTools.map(tool => button({ ...tool, text: true })).join('')}
    ${button({ action: 'line-numbers', label: '行号', icon: 'Hash', text: true, pressed: true })}
    ${button({ action: 'wrap', label: '自动换行', icon: 'WrapText', text: true, pressed: true })}
  </section>

  <main class="workspace" id="workspace">
    <div class="split-workspace" id="split-workspace">
      <section class="pane source-pane" aria-labelledby="source-label">
        <header class="pane-header"><span id="source-label">${icon('CodeXml')} Markdown 源码</span></header>
        <div class="source-host" id="source-host"></div>
      </section>
      <section class="pane preview-pane" aria-labelledby="preview-label">
        <header class="pane-header"><span id="preview-label">${icon('Eye')} 实时预览</span></header>
        <div class="paper-scroll"><article class="paper prose" id="preview"></article></div>
      </section>
    </div>
    <section class="pane rich-workspace" id="rich-workspace" aria-label="所见即所得" hidden>
      <div class="paper-scroll" id="rich-scroll"><div class="paper" id="rich-host"></div></div>
    </section>
  </main>

  <footer class="status-bar" aria-label="文档状态">
    <div class="status-document">
      <span id="local-status">${icon('Check')} <span>已保存到本机</span></span>
      <span id="metrics"></span>
      <span id="cursor-position"></span>
    </div>
    <div class="zoom-controls" role="group" aria-label="缩放">
      ${button({ action: 'zoom-out', label: '缩小', icon: 'Minus' })}
      <input id="zoom" type="range" min="70" max="150" step="5" value="100" aria-label="缩放比例" />
      ${button({ action: 'zoom-in', label: '放大', icon: 'Plus' })}
      <button type="button" id="zoom-value" data-action="zoom-reset" title="恢复实际大小">100%</button>
    </div>
  </footer>

  <dialog id="media-dialog" class="media-dialog" aria-labelledby="media-heading">
    <form id="media-form">
      <header><h2 id="media-heading"></h2>${button({ action: 'close-dialog', label: '关闭', icon: 'X' })}</header>
      <label for="media-text" id="media-text-label">显示文字</label>
      <input id="media-text" type="text" />
      <label for="media-url">地址</label>
      <input id="media-url" type="text" placeholder="https://…" required />
      <p id="media-error" role="alert" hidden>请输入有效的网页地址。</p>
      <div class="dialog-actions">
        <button type="button" class="secondary-button" data-action="close-dialog">取消</button>
        <button type="submit" class="primary-button">插入</button>
      </div>
    </form>
  </dialog>
  <div id="announcement" class="announcement" role="status" hidden></div>`
}
