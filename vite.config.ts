import { defineConfig, type Plugin } from 'vite'
import preact from '@preact/preset-vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

/** Schreibt sw.js mit der Liste aller gebauten Dateien; jede Änderung erzeugt eine neue Version. */
const pwa = (): Plugin => ({
  name: 'little-us-pwa', apply: 'build',
  generateBundle(_, bundle) {
    const files = ['./', './manifest.webmanifest', ...readdirSync('public/icons').filter(f => f.startsWith('icon') || f.startsWith('apple-touch')).map(f => './icons/' + f), ...Object.keys(bundle).filter(f => f !== 'index.html').map(f => './' + f)]
    const v = 'lu-' + createHash('sha1').update(Object.entries(bundle).map(([k, b]) => k + ('code' in b ? b.code : String(b.source).length)).join()).update(readFileSync('src/sw.js')).digest('hex').slice(0, 10)
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync('src/sw.js', 'utf8').replace('__VERSION__', v).replace('__FILES__', JSON.stringify(files)) })
  },
})
/** Vorschau: ohne Manifest, Icons und Service Worker */
const preview = (): Plugin => ({ name: 'little-us-vorschau', transformIndexHtml: h => h.replace(/<!--pwa-->[\s\S]*<!--\/pwa-->/, '') })
// `--mode demo` baut eine einzelne HTML-Datei ohne Service Worker (Vorschau). Der normale Build ist die PWA.
export default defineConfig(({ mode }) => ({
  define: { __VERSION__: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version), __BUILT__: JSON.stringify(new Date().toISOString()) },
  base: './', plugins: [preact(), ...(mode === 'demo' ? [preview(), viteSingleFile()] : [pwa()])],
  build: { outDir: mode === 'demo' ? 'dist-demo' : 'dist', target: ['es2022', 'safari16.4'], cssTarget: 'safari16.4', chunkSizeWarningLimit: 1500, copyPublicDir: mode !== 'demo' },
}))
