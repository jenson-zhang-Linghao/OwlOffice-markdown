import { redo, redoDepth, undo, undoDepth } from '@codemirror/commands'
import { EditorView } from '@codemirror/view'
import type { Editor } from '@tiptap/core'
import DOMPurify from 'dompurify'
import { Marked } from 'marked'
import { sampleMarkdown, sampleName } from './sample'
import { insertSourceBlock, insertSourceMedia, runSourceFormat, sourceHasFormat, sourceState, sourceViewOptions, syncSource } from './source-editor'
import { renderShell, type Mode } from './ui'
import './styles.css'

type Document = {
  name: string
  markdown: string
}

type RichSession = {
  editor: Editor
  tools: typeof import('./rich-editor')
  initialMarkdown: string
  initialDoc: Editor['state']['doc']
}

const storageKey = 'inkpage.document.v1'
const previewMarkdown = new Marked({ gfm: true })

function readDraft(): { document: Document; baseline: Document } {
  const sample = { name: sampleName, markdown: sampleMarkdown }
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (stored && typeof stored.document?.name === 'string' && typeof stored.document?.markdown === 'string') {
      const baseline = typeof stored.baseline?.name === 'string' && typeof stored.baseline?.markdown === 'string'
        ? stored.baseline
        : stored.document
      return { document: stored.document, baseline }
    }
  } catch {
    // Browsers can restrict local storage in private or embedded contexts.
  }
  return { document: sample, baseline: sample }
}

let { document: draft, baseline } = readDraft()
let mode: Mode = 'split'
let wrap = true
let numbers = true
let zoom = 100
let richSession: RichSession | null = null
let mediaKind: 'link' | 'image' = 'link'
let previewRequest = 0
let announcementTimeout = 0
let modeRequest = 0
let sourceEnding = lineEnding(draft.markdown)
let sourcePrefix = draft.markdown.startsWith('\uFEFF') ? '\uFEFF' : ''

function element<T extends HTMLElement = HTMLElement>(id: string) {
  const found = document.getElementById(id)
  if (!found) throw new Error(`Missing element: ${id}`)
  return found as T
}

const app = element('app')
app.innerHTML = renderShell()

const workspace = element('workspace')
const splitWorkspace = element('split-workspace')
const richWorkspace = element('rich-workspace')
const richHost = element('rich-host')
const filename = element<HTMLInputElement>('filename')
const fileInput = element<HTMLInputElement>('file-input')
const mediaDialog = element<HTMLDialogElement>('media-dialog')
const mediaText = element<HTMLInputElement>('media-text')
const mediaUrl = element<HTMLInputElement>('media-url')
const preview = element('preview')
const localStatus = element('local-status')
const metrics = element('metrics')
const cursorPosition = element('cursor-position')
const zoomInput = element<HTMLInputElement>('zoom')
const zoomValue = element('zoom-value')
const styleSelect = element<HTMLSelectElement>('paragraph-style')
const availableStyles = Array.from(styleSelect.options, option => option.value).filter(Boolean)
const allActions = [...app.querySelectorAll<HTMLButtonElement>('button[data-action]')]
const toolbarFormats = allActions.filter(button => button.hasAttribute('aria-pressed')
  && !['wrap', 'line-numbers'].includes(button.dataset.action!))

filename.value = draft.name

function lineEnding(markdown: string) {
  return markdown.match(/\r\n|\n|\r/)?.[0] ?? '\n'
}

function editableMarkdown() {
  return draft.markdown.slice(sourcePrefix.length)
}

function persist() {
  const label = localStatus.querySelector('span')
  try {
    localStorage.setItem(storageKey, JSON.stringify({ document: draft, baseline }))
    localStatus.classList.remove('status-unavailable')
    if (label) label.textContent = '已保存到本机'
  } catch {
    localStatus.classList.add('status-unavailable')
    if (label) label.textContent = '本机草稿不可用'
  }
}

function announce(message: string) {
  const output = element('announcement')
  output.textContent = message
  output.hidden = false
  window.clearTimeout(announcementTimeout)
  announcementTimeout = window.setTimeout(() => { output.hidden = true }, 3500)
}

function renderPreview() {
  if (previewRequest) cancelAnimationFrame(previewRequest)
  previewRequest = 0
  const content = previewMarkdown.parse(editableMarkdown(), { async: false })
  const cleaned = DOMPurify.sanitize(content, {
    RETURN_DOM_FRAGMENT: true,
    FORBID_TAGS: ['style', 'form', 'iframe', 'button', 'video', 'audio', 'object', 'embed'],
    FORBID_ATTR: ['style'],
  }) ?? document.createDocumentFragment()
  for (const link of cleaned.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
  }
  for (const input of cleaned.querySelectorAll<HTMLInputElement>('input')) {
    if (input.type === 'checkbox') input.disabled = true
    else input.remove()
  }
  preview.replaceChildren(cleaned)
}

function queuePreview() {
  if (mode !== 'split' || previewRequest) return
  previewRequest = requestAnimationFrame(renderPreview)
}

function updateCounts() {
  const count = draft.markdown.replace(/\p{Script=Han}/gu, ' $& ').match(/[\p{L}\p{N}]+/gu)?.length ?? 0
  metrics.textContent = `${count} 字 · ${draft.markdown.split(/\r\n|\n|\r/).length} 行`
}

function updateToolbar(view = source) {
  const hasFormat = (action: string) => mode === 'rich' && richSession
    ? richSession.tools.richHasFormat(richSession.editor, action)
    : sourceHasFormat(view, action)
  for (const button of allActions) {
    const action = button.dataset.action
    if (action === 'undo') button.disabled = mode === 'rich' ? !richSession?.editor.can().undo() : undoDepth(view.state) === 0
    if (action === 'redo') button.disabled = mode === 'rich' ? !richSession?.editor.can().redo() : redoDepth(view.state) === 0
  }
  for (const button of toolbarFormats) {
    const action = button.dataset.action!
    button.setAttribute('aria-pressed', String(hasFormat(action)))
  }
  styleSelect.value = availableStyles.find(hasFormat) ?? ''
  if (mode === 'split') {
    const cursor = view.state.selection.main.head
    const line = view.state.doc.lineAt(cursor)
    cursorPosition.textContent = `行 ${line.number}，列 ${cursor - line.from + 1}`
  }
}

function changeMarkdown(markdown: string) {
  if (markdown === draft.markdown) return
  draft = { ...draft, markdown }
  persist()
  updateCounts()
  queuePreview()
}

let applyingDocument = false
const onSourceUpdate: Parameters<typeof sourceState>[3] = update => {
  if (applyingDocument || mode !== 'split') return
  if (update.docChanged) changeMarkdown(sourcePrefix + update.state.doc.toString().replaceAll('\n', sourceEnding))
  if (update.docChanged || update.selectionSet) updateToolbar(update.view)
}

const source = new EditorView({
  state: sourceState(editableMarkdown(), wrap, numbers, onSourceUpdate),
  parent: element('source-host'),
})

async function changeMode(next: Mode) {
  const request = ++modeRequest
  if (next === mode) return
  if (next === 'rich') {
    let containsHtml = false
    previewMarkdown.walkTokens(previewMarkdown.lexer(editableMarkdown()), token => {
      if (token.type === 'html') containsHtml = true
    })
    if (containsHtml) {
      announce('这份文档含有 HTML，请在源码模式编辑。')
      return
    }
    const existing = richSession
    if (!existing || currentRichMarkdown(existing) !== draft.markdown) {
      const initialMarkdown = draft.markdown
      try {
        const tools = await import('./rich-editor')
        if (request !== modeRequest || initialMarkdown !== draft.markdown) return
        existing?.editor.destroy()
        richSession = null
        const editor = tools.createRichEditor(richHost, editableMarkdown(), () => {
          if (!richSession) return
          changeMarkdown(currentRichMarkdown(richSession))
        }, () => updateToolbar())
        richSession = { editor, tools, initialMarkdown, initialDoc: editor.state.doc }
      } catch {
        if (request === modeRequest) announce('所见即所得编辑器暂时无法加载，请重试。')
        return
      }
      element('rich-scroll').scrollTop = 0
    }
  }

  mode = next
  splitWorkspace.hidden = mode !== 'split'
  richWorkspace.hidden = mode !== 'rich'
  cursorPosition.hidden = mode !== 'split'

  if (mode === 'split') {
    applyingDocument = true
    syncSource(source, editableMarkdown())
    applyingDocument = false
    renderPreview()
    source.requestMeasure()
  }

  for (const button of app.querySelectorAll<HTMLButtonElement>('[data-mode]')) {
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode))
  }
  for (const button of allActions.filter(button => ['line-numbers', 'wrap'].includes(button.dataset.action!))) {
    button.disabled = mode === 'rich'
  }
  updateToolbar()
}

function currentRichMarkdown(session: RichSession) {
  return session.editor.state.doc.eq(session.initialDoc)
    ? session.initialMarkdown
    : sourcePrefix + session.editor.getMarkdown().replaceAll('\n', sourceEnding)
}

function replaceDocument(next: Document) {
  modeRequest++
  if (mode === 'rich') changeMode('split')
  richSession?.editor.destroy()
  richSession = null
  draft = next
  baseline = next
  sourceEnding = lineEnding(next.markdown)
  sourcePrefix = next.markdown.startsWith('\uFEFF') ? '\uFEFF' : ''
  filename.value = draft.name
  applyingDocument = true
  source.setState(sourceState(editableMarkdown(), wrap, numbers, onSourceUpdate))
  source.scrollDOM.scrollTop = 0
  applyingDocument = false
  persist()
  renderPreview()
  preview.parentElement?.scrollTo(0, 0)
  updateCounts()
  updateToolbar()
  source.focus()
}

function canReplaceDocument() {
  return (draft.markdown === baseline.markdown && draft.name === baseline.name)
    || window.confirm('当前文档有尚未导出的修改。切换文档会替换本机草稿，确定继续？')
}

function saveDocument() {
  const name = draft.name.trim().replace(/[\\/:*?"<>|]/g, '-').replace(/\.+$/g, '') || '未命名'
  const url = URL.createObjectURL(new Blob([draft.markdown], { type: 'text/markdown;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${name}.md`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  baseline = draft
  persist()
  announce(`已导出 ${name}.md`)
}

function setZoom(value: number) {
  zoom = Math.max(70, Math.min(150, value))
  workspace.style.setProperty('--content-scale', String(zoom / 100))
  zoomInput.value = String(zoom)
  zoomInput.style.setProperty('--range-fill', `${(zoom - 70) / 80 * 100}%`)
  zoomValue.textContent = `${zoom}%`
  for (const button of allActions.filter(button => button.dataset.action === 'zoom-out')) button.disabled = zoom === 70
  for (const button of allActions.filter(button => button.dataset.action === 'zoom-in')) button.disabled = zoom === 150
  if (mode === 'split') source.requestMeasure()
}

function openMedia(kind: 'link' | 'image') {
  mediaKind = kind
  element('media-heading').textContent = kind === 'link' ? '插入链接' : '插入图片'
  element('media-text-label').textContent = kind === 'link' ? '显示文字' : '替代文字'
  if (mode === 'rich' && richSession) {
    const { state } = richSession.editor
    mediaText.value = state.doc.textBetween(state.selection.from, state.selection.to, ' ')
  } else {
    mediaText.value = source.state.sliceDoc(source.state.selection.main.from, source.state.selection.main.to)
  }
  mediaUrl.value = ''
  element('media-error').hidden = true
  mediaDialog.showModal()
  mediaUrl.focus()
}

function handleAction(action: string) {
  switch (action) {
    case 'new':
      if (canReplaceDocument()) replaceDocument({ name: '未命名', markdown: '' })
      return
    case 'open':
      if (canReplaceDocument()) fileInput.click()
      return
    case 'save':
      saveDocument()
      return
    case 'link':
    case 'image':
      openMedia(action)
      return
    case 'close-dialog':
      mediaDialog.close()
      return
    case 'zoom-out':
      setZoom(zoom - 10)
      return
    case 'zoom-in':
      setZoom(zoom + 10)
      return
    case 'zoom-reset':
      setZoom(100)
      return
    case 'line-numbers':
    case 'wrap':
      if (action === 'wrap') wrap = !wrap
      else numbers = !numbers
      sourceViewOptions(source, wrap, numbers)
      for (const button of allActions.filter(button => button.dataset.action === action)) {
        button.setAttribute('aria-pressed', String(action === 'wrap' ? wrap : numbers))
      }
      return
  }

  if (mode === 'rich' && richSession) {
    richSession.tools.runRichFormat(richSession.editor, action)
    updateToolbar()
    return
  }

  if (action === 'undo') undo(source)
  else if (action === 'redo') redo(source)
  else if (!runSourceFormat(source, action)) insertSourceBlock(source, action)
  source.focus()
}

app.addEventListener('pointerdown', event => {
  const button = (event.target as HTMLElement).closest('.ribbon button, .quick-history button')
  if (button) event.preventDefault()
})

app.addEventListener('click', event => {
  const button = (event.target as HTMLElement).closest('button')
  if (!button) return
  const { action, mode: nextMode } = button.dataset
  if (action) handleAction(action)
  if (nextMode) changeMode(nextMode as Mode)
})

filename.addEventListener('input', () => {
  draft = { ...draft, name: filename.value }
  persist()
})

filename.addEventListener('blur', () => {
  const name = filename.value.trim() || '未命名'
  filename.value = name
  if (name === draft.name) return
  draft = { ...draft, name }
  persist()
})

filename.addEventListener('keydown', event => {
  if (event.key === 'Enter') filename.blur()
})

fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0]
  fileInput.value = ''
  if (!file) return
  const previous = draft
  try {
    const text = new TextDecoder('utf-8', { ignoreBOM: true, fatal: true }).decode(await file.arrayBuffer())
    if (previous !== draft && !canReplaceDocument()) return
    const name = file.name.replace(/\.(md|markdown|mkd|txt)$/i, '')
    replaceDocument({ name: name || '未命名', markdown: text })
    announce(`已打开 ${file.name}`)
  } catch {
    announce('无法打开文件，请选择 UTF-8 编码的 Markdown 文件。')
  }
})

element('media-form').addEventListener('submit', event => {
  event.preventDefault()
  let address: URL
  try {
    address = new URL(mediaUrl.value.trim())
    if (!['https:', 'http:'].includes(address.protocol)) throw new Error('Unsupported URL')
  } catch {
    element('media-error').hidden = false
    mediaUrl.focus()
    return
  }
  const label = mediaText.value.trim() || (mediaKind === 'link' ? address.href : '')
  mediaDialog.close()
  if (mode === 'rich' && richSession) richSession.tools.insertRichMedia(richSession.editor, mediaKind, label, address.href)
  else {
    insertSourceMedia(source, mediaKind, label, address.href)
    source.focus()
  }
})

zoomInput.addEventListener('input', () => setZoom(Number(zoomInput.value)))
styleSelect.addEventListener('change', () => {
  if (styleSelect.value) handleAction(styleSelect.value)
})

document.addEventListener('keydown', event => {
  if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 's') return
  event.preventDefault()
  if (!mediaDialog.open) saveDocument()
})

persist()
renderPreview()
updateCounts()
updateToolbar()
setZoom(100)
