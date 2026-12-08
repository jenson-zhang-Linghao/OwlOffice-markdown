import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { Compartment, EditorSelection, EditorState, Text, Transaction } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import { tags } from '@lezer/highlight'
import { basicSetup } from 'codemirror'
import { headingLevelFor } from './headings'
import type { Copy } from './i18n'

const headingPattern = /^ {0,3}#{1,6}(?:[ \t]+|$)/

export const blockKinds = {
  paragraph: { pattern: headingPattern, prefix: '' },
  bullet: { pattern: /^(\s*)(?:[-+*]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, prefix: '- ' },
  ordered: { pattern: /^(\s*)(?:[-+*]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, prefix: (index: number) => `${index + 1}. ` },
  task: { pattern: /^(\s*)(?:[-+*]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, prefix: '- [ ] ' },
  quote: { pattern: /^\s*> ?/, prefix: '> ' },
}

const inlineMarkers = { bold: '**', italic: '_', strike: '~~', code: '`' }

const highlight = HighlightStyle.define([
  { tag: tags.heading, color: '#246454', fontWeight: '650' },
  { tag: tags.strong, color: '#265e50', fontWeight: '700' },
  { tag: tags.emphasis, color: '#265e50', fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through' },
  { tag: tags.quote, color: '#58726a' },
  { tag: tags.monospace, color: '#9a5330' },
  { tag: [tags.link, tags.url], color: '#2c7564', textDecoration: 'underline' },
  { tag: tags.processingInstruction, color: '#798f87' },
])

const withoutLineNumbers = EditorView.theme({ '.cm-gutter.cm-lineNumbers': { display: 'none !important' } })
export const wrapping = new Compartment()
export const numbering = new Compartment()
const locale = new Compartment()

function sourceLocale(copy: Copy) {
  return [
    EditorState.phrases.of(copy.editorPhrases),
    EditorView.contentAttributes.of({ 'aria-label': copy.sourceEditor, spellcheck: 'false' }),
  ]
}

export function localizeSource(view: EditorView, copy: Copy) {
  view.dispatch({ effects: locale.reconfigure(sourceLocale(copy)) })
}

export function sourceState(text: string, wrap: boolean, numbers: boolean, onUpdate: Parameters<typeof EditorView.updateListener.of>[0], copy: Copy) {
  return EditorState.create({
    doc: normalizeLineEndings(text),
    extensions: [
      markdown({ base: markdownLanguage, completeHTMLTags: false }),
      keymap.of([
        { key: 'Mod-b', run: view => runSourceFormat(view, 'bold') },
        { key: 'Mod-i', run: view => runSourceFormat(view, 'italic') },
      ]),
      basicSetup,
      syntaxHighlighting(highlight),
      wrapping.of(wrap ? EditorView.lineWrapping : []),
      numbering.of(numbers ? [] : withoutLineNumbers),
      locale.of(sourceLocale(copy)),
      EditorView.updateListener.of(onUpdate),
    ],
  })
}

export function sourceViewOptions(view: EditorView, wrap: boolean, numbers: boolean) {
  view.dispatch({
    effects: [
      wrapping.reconfigure(wrap ? EditorView.lineWrapping : []),
      numbering.reconfigure(numbers ? [] : withoutLineNumbers),
    ],
  })
}

function normalizeLineEndings(text: string) {
  return text.replace(/\r\n?/g, '\n')
}

export function syncSource(view: EditorView, text: string) {
  const before = view.state.doc.toString()
  const after = normalizeLineEndings(text)
  if (before === after) return

  let start = 0
  while (start < before.length && start < after.length && before[start] === after[start]) start++

  let previousEnd = before.length
  let nextEnd = after.length
  while (previousEnd > start && nextEnd > start && before[previousEnd - 1] === after[nextEnd - 1]) {
    previousEnd--
    nextEnd--
  }

  view.dispatch({
    changes: { from: start, to: previousEnd, insert: Text.of(after.slice(start, nextEnd).split('\n')) },
    annotations: Transaction.addToHistory.of(false),
  })
}

function inline(view: EditorView, marker: string) {
  const { state } = view
  view.dispatch({
    ...state.changeByRange(range => {
      const { from, to } = range
      const selected = state.sliceDoc(from, to)
      const left = from - marker.length
      const right = to + marker.length
      if (left >= 0 && right <= state.doc.length
        && state.sliceDoc(left, from) === marker && state.sliceDoc(to, right) === marker) {
        return { changes: { from: left, to: right, insert: selected }, range: EditorSelection.range(left, left + selected.length) }
      }

      if (selected.length >= marker.length * 2 && selected.startsWith(marker) && selected.endsWith(marker)) {
        const plain = selected.slice(marker.length, -marker.length)
        return { changes: { from, to, insert: plain }, range: EditorSelection.range(from, from + plain.length) }
      }

      const start = from + marker.length
      return {
        changes: { from, to, insert: marker + selected + marker },
        range: EditorSelection.range(start, start + selected.length),
      }
    }),
    scrollIntoView: true,
    userEvent: 'input.format',
  })
  return true
}

function block(view: EditorView, { pattern, prefix }: (typeof blockKinds)[keyof typeof blockKinds], kind?: keyof typeof blockKinds) {
  const { state } = view
  const selectedLines = new Set<number>()
  for (const range of state.selection.ranges) {
    const first = state.doc.lineAt(range.from).number
    const last = state.doc.lineAt(Math.max(range.from, range.to - 1)).number
    for (let line = first; line <= last; line++) selectedLines.add(line)
  }

  const lines = [...selectedLines].sort((left, right) => left - right).map(number => state.doc.line(number))
  const isList = kind === 'bullet' || kind === 'ordered' || kind === 'task'
  const remove = kind !== undefined && (isList || kind === 'quote')
    && lines.every(({ text }) => blockIsActive(text, kind))

  const changes = lines.map(({ text, from }, index) => {
    const existing = text.match(pattern)
    const indent = existing?.[1] ?? (isList ? text.match(/^\s*/)?.[0] ?? '' : '')
    const marker = typeof prefix === 'function' ? prefix(index) : prefix
    const before = existing?.[0].length ?? indent.length
    return { from: from + indent.length, to: from + before, insert: remove ? '' : marker }
  })

  view.dispatch({ changes, scrollIntoView: true, userEvent: 'input.format' })
  return true
}

export function blockIsActive(text: string, kind: keyof typeof blockKinds) {
  switch (kind) {
    case 'paragraph': return !headingPattern.test(text)
    case 'bullet': return /^\s*[-+*]\s+(?!\s|\[[ xX]\]\s)/.test(text)
    case 'ordered': return /^\s*\d+[.)]\s+(?!\s|\[[ xX]\]\s)/.test(text)
    case 'task': return /^\s*(?:[-+*]|\d+[.)])\s+\[[ xX]\](?:\s|$)/.test(text)
    case 'quote': return /^\s*>/.test(text)
  }
}

export function isBlockKind(kind: string): kind is keyof typeof blockKinds {
  return Object.hasOwn(blockKinds, kind)
}

export function sourceHasFormat(view: EditorView, kind: string) {
  const { state } = view
  const { from, to, head } = state.selection.main
  const level = headingLevelFor(kind)
  if (level) return state.doc.lineAt(head).text.match(headingPattern)?.[0].trim().length === level
  if (isBlockKind(kind)) return blockIsActive(state.doc.lineAt(head).text, kind)
  if (!Object.hasOwn(inlineMarkers, kind)) return false
  const marker = inlineMarkers[kind as keyof typeof inlineMarkers]
  const selected = state.sliceDoc(from, to)
  return (selected.length >= marker.length * 2 && selected.startsWith(marker) && selected.endsWith(marker))
    || (from >= marker.length && to + marker.length <= state.doc.length
      && state.sliceDoc(from - marker.length, from) === marker
      && state.sliceDoc(to, to + marker.length) === marker)
}

export function runSourceFormat(view: EditorView, kind: string) {
  const level = headingLevelFor(kind)
  if (level) return block(view, { pattern: headingPattern, prefix: `${'#'.repeat(level)} ` })
  if (isBlockKind(kind)) return block(view, blockKinds[kind], kind)
  if (Object.hasOwn(inlineMarkers, kind)) return inline(view, inlineMarkers[kind as keyof typeof inlineMarkers])
  return false
}

export function insertSourceBlock(view: EditorView, kind: string, heading: Copy['heading']) {
  const { from, to } = view.state.selection.main
  const selected = view.state.sliceDoc(from, to)
  const previous = view.state.sliceDoc(Math.max(0, from - 2), from)
  const following = view.state.sliceDoc(to, to + 2)
  const before = from === 0 || previous.endsWith('\n\n') ? '' : previous.endsWith('\n') ? '\n' : '\n\n'
  const after = to === view.state.doc.length ? '\n' : following.startsWith('\n\n') ? '' : following.startsWith('\n') ? '\n' : '\n\n'
  let content: string
  let cursor: number

  switch (kind) {
    case 'codeblock': {
      const fence = '`'.repeat(Math.max(3, ...Array.from(selected.matchAll(/`+/g), match => match[0].length + 1)))
      content = `${fence}\n${selected}\n${fence}`
      cursor = fence.length + 1
      break
    }
    case 'table':
      content = `| ${[1, 2, 3].map(heading).join(' | ')} |\n| --- | --- | --- |\n|  |  |  |`
      cursor = 2
      break
    case 'rule':
      content = '---'
      cursor = content.length + after.length
      break
    default:
      return
  }

  view.dispatch({
    changes: { from, to, insert: before + content + after },
    selection: EditorSelection.cursor(from + before.length + cursor),
    scrollIntoView: true,
    userEvent: 'input.format',
  })
}

export function insertSourceMedia(view: EditorView, kind: 'link' | 'image', label: string, address: string) {
  const { from, to } = view.state.selection.main
  const escapedLabel = label.replace(/[\\[\]]/g, '\\$&')
  const text = `${kind === 'image' ? '!' : ''}[${escapedLabel}](<${address}>)`
  view.dispatch({
    changes: { from, to, insert: text },
    selection: EditorSelection.cursor(from + text.length),
    scrollIntoView: true,
    userEvent: 'input.format',
  })
}
