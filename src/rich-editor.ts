import { Editor } from '@tiptap/core'
import Image from '@tiptap/extension-image'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { TableKit } from '@tiptap/extension-table'
import { Markdown } from '@tiptap/markdown'
import StarterKit from '@tiptap/starter-kit'
import { Marked, type marked } from 'marked'
import { headingLevelFor, headingLevels } from './headings'

const formats = {
  bold: 'bold',
  italic: 'italic',
  strike: 'strike',
  code: 'code',
  bullet: 'bulletList',
  ordered: 'orderedList',
  task: 'taskList',
  quote: 'blockquote',
  paragraph: 'paragraph',
}

export function createRichEditor(element: HTMLElement, markdown: string, onChange: () => void, onTransaction: () => void) {
  // Tiptap registers custom tokenizers on this parser. Each editor needs its own instance.
  const parser = new Marked({ gfm: true })
  return new Editor({
    element,
    extensions: [
      StarterKit.configure({
        trailingNode: false,
        link: { openOnClick: false },
        heading: { levels: [...headingLevels] },
      }),
      TaskList,
      TaskItem.configure({ nested: true, HTMLAttributes: { 'data-type': 'taskItem' } }),
      TableKit.configure({ table: { resizable: false } }),
      Image,
      Markdown.configure({ marked: parser as unknown as typeof marked }),
    ],
    content: markdown,
    contentType: 'markdown',
    editorProps: { attributes: { class: 'prose', 'aria-label': '所见即所得编辑区' } },
    onUpdate: onChange,
    onTransaction,
  })
}

export function richHasFormat(editor: Editor, name: string) {
  const level = headingLevelFor(name)
  if (level) return editor.isActive('heading', { level })
  if (name === 'paragraph') {
    return editor.isActive('paragraph') && !['bulletList', 'orderedList', 'taskList', 'blockquote'].some(node => editor.isActive(node))
  }
  return Object.hasOwn(formats, name) && editor.isActive(formats[name as keyof typeof formats])
}

export function runRichFormat(editor: Editor, name: string) {
  const command = editor.chain().focus()
  const level = headingLevelFor(name)
  if (level) return command.setHeading({ level }).run()
  switch (name) {
    case 'undo': return command.undo().run()
    case 'redo': return command.redo().run()
    case 'bold': return command.toggleBold().run()
    case 'italic': return command.toggleItalic().run()
    case 'strike': return command.toggleStrike().run()
    case 'code': return command.toggleCode().run()
    case 'paragraph': return command.setParagraph().run()
    case 'bullet': return command.toggleBulletList().run()
    case 'ordered': return command.toggleOrderedList().run()
    case 'task': return command.toggleTaskList().run()
    case 'quote': return command.toggleBlockquote().run()
    case 'table': return command.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
    case 'codeblock': return command.toggleCodeBlock().run()
    case 'rule': return command.setHorizontalRule().run()
    default: return false
  }
}

export function insertRichMedia(editor: Editor, kind: 'link' | 'image', label: string, address: string) {
  if (kind === 'image') {
    editor.chain().focus().setImage({ src: address, alt: label }).run()
    return
  }

  editor.chain().focus().insertContent({
    type: 'text', text: label, marks: [{ type: 'link', attrs: { href: address } }],
  }).run()
}
