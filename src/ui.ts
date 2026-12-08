import {
  Bold, Check, ChevronDown, Code, CodeXml, Columns2, Download, Eye,
  FilePlus2, FileText, FolderOpen, Hash, Image, Italic, Link2, List, ListOrdered,
  ListTodo, Minus, PenLine, Plus, Quote, Redo2, Strikethrough,
  Table2, Undo2, WrapText, X,
} from 'lucide-static'
import { headingLevels } from './headings'
import type { Copy, TextKey } from './i18n'

const icons = {
  Bold, Check, ChevronDown, Code, CodeXml, Columns2, Download, Eye,
  FilePlus2, FileText, FolderOpen, Hash, Image, Italic, Link2, List, ListOrdered,
  ListTodo, Minus, PenLine, Plus, Quote, Redo2, Strikethrough,
  Table2, Undo2, WrapText, X,
}

export type Mode = 'split' | 'rich'

type Tool = {
  action: string
  label: TextKey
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
    data-label="${label}" data-tooltip="${label}"${pressed === undefined ? '' : ` aria-pressed="${pressed}"`}>
    ${icon(name)}${text ? `<span data-text="${label}"></span>` : ''}</button>`
}

const history = [
  { action: 'undo', label: 'undo', icon: 'Undo2' },
  { action: 'redo', label: 'redo', icon: 'Redo2' },
] satisfies Tool[]

const formats = [
  { action: 'bold', label: 'bold', icon: 'Bold' },
  { action: 'italic', label: 'italic', icon: 'Italic' },
  { action: 'strike', label: 'strike', icon: 'Strikethrough' },
  { action: 'code', label: 'code', icon: 'Code' },
  { action: 'bullet', label: 'bullet', icon: 'List' },
  { action: 'ordered', label: 'ordered', icon: 'ListOrdered' },
  { action: 'task', label: 'task', icon: 'ListTodo' },
  { action: 'quote', label: 'quote', icon: 'Quote' },
] satisfies Tool[]

const insertTools = [
  { action: 'link', label: 'link', icon: 'Link2' },
  { action: 'image', label: 'image', icon: 'Image' },
  { action: 'table', label: 'table', icon: 'Table2' },
  { action: 'codeblock', label: 'codeBlock', icon: 'CodeXml' },
  { action: 'rule', label: 'divider', icon: 'Minus' },
] satisfies Tool[]

export function renderShell() {
  return `
  <header class="app-header">
    <div class="header-brand">
      <h1 class="brand"><span class="brand-mark">${icon('FileText')}</span><span data-text="brand"></span></h1>
      <a id="language-switch" class="language-switch" data-label="language" data-tooltip="language"></a>
    </div>
    <div class="document-title">
      <input id="filename" type="text" data-label="fileName" spellcheck="false" maxlength="150" />
      <span class="file-extension">.md</span>
    </div>
    <div class="quick-actions" role="group" data-label="quickActions">
      <div class="quick-history">${history.map(button).join('')}</div>
      ${button({ action: 'new', label: 'newDocument', icon: 'FilePlus2' })}
      ${button({ action: 'open', label: 'openFile', icon: 'FolderOpen' })}
      ${button({ action: 'save', label: 'saveFile', icon: 'Download', className: 'save-button' })}
    </div>
    <input id="file-input" type="file" accept=".md,.markdown,.mkd,.txt,text/markdown,text/plain" hidden />
  </header>

  <section class="ribbon" data-label="toolbar">
    <div class="mode-switch" role="group" data-label="mode">
      <button type="button" data-mode="split" aria-pressed="true">${icon('Columns2')}<span data-text="split"></span></button>
      <button type="button" data-mode="rich" aria-pressed="false">${icon('PenLine')}<span data-text="rich"></span></button>
    </div>
    ${formats.map(tool => button({ ...tool, pressed: false })).join('')}
    <div class="style-picker">
      <select id="paragraph-style" data-label="paragraphStyle" data-tooltip="paragraphStyle">
        <option value="" data-text="paragraphStyle" disabled hidden></option>
        <option value="paragraph" data-text="paragraph"></option>
        ${headingLevels.map(level => `<option value="heading${level}" data-heading="${level}"></option>`).join('')}
      </select>
      ${icon('ChevronDown')}
    </div>
    ${insertTools.map(tool => button({ ...tool, text: true })).join('')}
    ${button({ action: 'line-numbers', label: 'lineNumbers', icon: 'Hash', text: true, pressed: true })}
    ${button({ action: 'wrap', label: 'lineWrap', icon: 'WrapText', text: true, pressed: true })}
  </section>

  <main class="workspace" id="workspace">
    <div class="split-workspace" id="split-workspace">
      <section class="pane source-pane" aria-labelledby="source-label">
        <header class="pane-header"><span id="source-label">${icon('CodeXml')}<span data-text="source"></span></span></header>
        <div class="source-host" id="source-host"></div>
      </section>
      <section class="pane preview-pane" aria-labelledby="preview-label">
        <header class="pane-header"><span id="preview-label">${icon('Eye')}<span data-text="preview"></span></span></header>
        <div class="paper-scroll"><article class="paper prose" id="preview"></article></div>
      </section>
    </div>
    <section class="pane rich-workspace" id="rich-workspace" data-label="rich" hidden>
      <div class="paper-scroll" id="rich-scroll"><div class="paper" id="rich-host"></div></div>
    </section>
  </main>

  <footer class="status-bar" data-label="documentStatus">
    <div class="status-document">
      <span id="local-status">${icon('Check')} <span></span></span>
      <span id="metrics"></span>
      <span id="cursor-position"></span>
    </div>
    <div class="zoom-controls" role="group" data-label="zoom">
      ${button({ action: 'zoom-out', label: 'zoomOut', icon: 'Minus' })}
      <input id="zoom" type="range" min="70" max="150" step="5" value="100" data-label="zoomLevel" />
      ${button({ action: 'zoom-in', label: 'zoomIn', icon: 'Plus' })}
      <button type="button" id="zoom-value" data-action="zoom-reset" data-tooltip="zoomReset">100%</button>
    </div>
  </footer>

  <dialog id="media-dialog" class="media-dialog" aria-labelledby="media-heading">
    <form id="media-form">
      <header><h2 id="media-heading"></h2>${button({ action: 'close-dialog', label: 'close', icon: 'X' })}</header>
      <label for="media-text" id="media-text-label"></label>
      <input id="media-text" type="text" />
      <label for="media-url" data-text="url"></label>
      <input id="media-url" type="text" placeholder="https://…" required />
      <p id="media-error" data-text="invalidUrl" role="alert" hidden></p>
      <div class="dialog-actions">
        <button type="button" class="secondary-button" data-action="close-dialog" data-text="cancel"></button>
        <button type="submit" class="primary-button" data-text="insert"></button>
      </div>
    </form>
  </dialog>
  <div id="announcement" class="announcement" role="status" hidden></div>`
}

export function translateShell(app: HTMLElement, copy: Copy) {
  for (const element of app.querySelectorAll<HTMLElement>('[data-text], [data-label], [data-tooltip], [data-heading]')) {
    const { text, label, tooltip, heading } = element.dataset
    if (text) element.textContent = copy[text as TextKey]
    if (label) element.setAttribute('aria-label', copy[label as TextKey])
    if (tooltip) element.title = copy[tooltip as TextKey]
    if (heading) element.textContent = copy.heading(Number(heading))
  }
}
