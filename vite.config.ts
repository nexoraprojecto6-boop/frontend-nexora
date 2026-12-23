import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Endereço público do site (define VITE_SITE_URL se tiveres domínio próprio).
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL
const site = (process.env.VITE_SITE_URL || process.env.RENDER_EXTERNAL_URL || (vercel ? `https://${vercel}` : '')).replace(/\/$/, '')

// Gera robots.txt, sitemap.xml e o link canónico no build.
const seo = (): Plugin => ({
  name: 'nexora-seo',
  transformIndexHtml: () => site ? [
    { tag: 'link', attrs: { rel: 'canonical', href: `${site}/` }, injectTo: 'head' },
    { tag: 'meta', attrs: { property: 'og:url', content: `${site}/` }, injectTo: 'head' },
  ] : [],
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\nDisallow: /admin\n${site ? `Sitemap: ${site}/sitemap.xml\n` : ''}` })
    if (site) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site}/</loc></url></urlset>\n` })
  },
})

export default defineConfig({
  plugins: [react(), seo()],
  build: {
    outDir: 'dist',
  },
})
