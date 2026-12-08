import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    license: { fileName: 'THIRD_PARTY_LICENSES.md' },
    rollupOptions: {
      output: {
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          if (/\/node_modules\/@lezer\/(css|html|javascript|markdown)\//.test(id)) return 'editor-grammars'
          if (/\/node_modules\/(dompurify|marked)\//.test(id)) return 'markdown-renderer'
        },
      },
    },
  },
})
