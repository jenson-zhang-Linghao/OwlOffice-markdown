import { defineConfig, loadEnv, type HtmlTagDescriptor, type Plugin } from 'vite'
import { pageMetadata } from './src/i18n'

function configuredSiteUrl(value: string | undefined) {
  if (!value) return
  const url = new URL(value)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('OWLOFFICE_MARKDOWN_SITE_URL must be an HTTP(S) base URL without credentials, a query, or a fragment.')
  }
  if (!url.pathname.endsWith('/')) url.pathname += '/'
  return url
}

function searchMetadata(siteUrl: URL | undefined): Plugin {
  const alternateUrls = siteUrl && {
    'zh-CN': siteUrl.href,
    en: new URL('en/', siteUrl).href,
    'x-default': siteUrl.href,
  }

  return {
    name: 'owloffice-markdown-search-metadata',
    transformIndexHtml(_, context) {
      const language = context.filename.replaceAll('\\', '/').endsWith('/en/index.html') ? 'en' : 'zh-CN'
      const metadata = pageMetadata[language]
      const other = pageMetadata[language === 'en' ? 'zh-CN' : 'en']
      const tags: HtmlTagDescriptor[] = [
        { tag: 'title', children: metadata.title },
        { tag: 'meta', attrs: { name: 'description', content: metadata.description } },
        { tag: 'meta', attrs: { property: 'og:type', content: 'website' } },
        { tag: 'meta', attrs: { property: 'og:site_name', content: 'OwlOffice Markdown' } },
        { tag: 'meta', attrs: { property: 'og:title', content: metadata.title } },
        { tag: 'meta', attrs: { property: 'og:description', content: metadata.description } },
        { tag: 'meta', attrs: { property: 'og:locale', content: metadata.locale } },
        { tag: 'meta', attrs: { property: 'og:locale:alternate', content: other.locale } },
      ]
      if (alternateUrls) {
        const href = alternateUrls[language]
        tags.push(
          { tag: 'link', attrs: { rel: 'canonical', href } },
          { tag: 'meta', attrs: { property: 'og:url', content: href } },
        )
        for (const [hreflang, href] of Object.entries(alternateUrls)) {
          tags.push({ tag: 'link', attrs: { rel: 'alternate', hreflang, href } })
        }
      }
      return tags.map(tag => ({ ...tag, injectTo: 'head' as const }))
    },
    generateBundle() {
      if (!alternateUrls) return
      const escape = (url: string) => url.replaceAll('&', '&amp;')
      const alternateLinks = Object.entries(alternateUrls).map(([language, url]) =>
        `    <xhtml:link rel="alternate" hreflang="${language}" href="${escape(url)}" />`).join('\n')
      const pages = [alternateUrls['zh-CN'], alternateUrls.en].map(url =>
        `  <url>\n    <loc>${escape(url)}</loc>\n${alternateLinks}\n  </url>`).join('\n')
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${pages}\n</urlset>\n`,
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const environment = loadEnv(mode, '.', 'OWLOFFICE_MARKDOWN_')
  return {
    base: './',
    plugins: [searchMetadata(configuredSiteUrl(environment.OWLOFFICE_MARKDOWN_SITE_URL))],
    build: {
      license: { fileName: 'THIRD_PARTY_LICENSES.md' },
      rollupOptions: {
        input: ['index.html', 'en/index.html'],
        output: {
          onlyExplicitManualChunks: true,
          manualChunks(id) {
            if (/\/node_modules\/@lezer\/(css|html|javascript|markdown)\//.test(id)) return 'editor-grammars'
            if (/\/node_modules\/(dompurify|marked)\//.test(id)) return 'markdown-renderer'
          },
        },
      },
    },
  }
})
