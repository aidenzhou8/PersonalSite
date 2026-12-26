import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { LETTERS } from './src/letters.jsx'

// the letters as plain text in the page itself, for anything that can't run the sea
const plain = () => ({
  name: 'plain-letters',
  transformIndexHtml: (html) =>
    html.replace('<div id="root"></div>', (root) => {
      const letters = LETTERS.map((l) => h('section', { key: l.id }, h('h2', null, l.title), l.body))
      return `${root}\n    <noscript>${renderToStaticMarkup(h('main', { className: 'plain' }, h('h1', null, 'Aiden Zhou'), letters))}</noscript>`
    }),
})

export default defineConfig({
  plugins: [react(), plain()],
  server: {
    watch: {
      usePolling: Boolean(process.env.CHOKIDAR_USEPOLLING),
    },
  },
})
