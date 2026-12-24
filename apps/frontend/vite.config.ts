import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'
import mkcert from 'vite-plugin-mkcert'
import vueDevTools from 'vite-plugin-vue-devtools'
import {
  devServerOptions,
  hostname,
  mdnsName,
  multiadminProxy,
  opnsenseProxy,
} from '../../packages/shared/vite.common'
import { manualChunks } from './vite.chunks'
import { inspectorUsage } from './vite.inspector'
import { launchImages } from './vite.launchImages'

// Where .env lives. Only VITE_* variables from it reach the browser bundle.
const repoRoot = fileURLToPath(new URL('../../', import.meta.url))

export default defineConfig(({ mode }) => {
  // The same flag the app reads from import.meta.env (src/lib/mode.ts).
  const appMode = loadEnv(mode, repoRoot, 'VITE_').VITE_10SENSE_MODE
  const multi = appMode === 'multi'
  // `pnpm dev`: the app as the firewall serves it, on the login session.
  const plugin = appMode === 'plugin'

  return {
    envDir: repoRoot,
    // The devtools toolbar is served by the dev server only; builds leave it out.
    // mkcert serves HTTPS with a certificate from a local CA, which it creates and installs
    // on first run. It keeps them in ~/.vite-plugin-mkcert, so the CA key stays out of the repo.
    // vuetify: imports only the Vuetify components a template uses, with their styles.
    plugins: [
      vue(),
      vuetify({ autoImport: true }),
      vueDevTools(),
      inspectorUsage(),
      launchImages(),
      mkcert({ hosts: [hostname, mdnsName] }),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@shared': fileURLToPath(new URL('../../packages/shared', import.meta.url)),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks,
          // Only the modules manualChunks names go into its chunks. By default a chunk
          // also takes every dependency not named elsewhere, the first chunk to reach it
          // wins, and a feature's chunk could take a module of the entry.
          onlyExplicitManualChunks: true,
          // Merges chunks below this size (in bytes before minification) into the chunk
          // that adds the least unused code, so a page fetches fewer, larger files. Rollup
          // keeps a chunk apart when merging it would run its top-level code at another time
          // (zod schemas, Vuetify props factories, route tables), so many small chunks stay.
          // Above 20 kB no more chunks merge.
          experimentalMinChunkSize: 20_000,
        },
      },
    },
    server: {
      ...devServerOptions,
      // Multi-admin has no login and reaches every stored firewall: this machine only.
      ...(multi ? { host: 'localhost' } : {}),
      port: 5173,
      strictPort: true,
      // Transforms the views when the server starts, so the Vuetify components they
      // use are pre-bundled before a page opens: no reload for a dependency found late.
      warmup: {
        clientFiles: ['./src/features/**/views/*.vue'],
      },
      proxy: multi
        ? multiadminProxy()
        : plugin
          ? // The browser's own session for everything, and no API key.
            opnsenseProxy(mode, ['/api', '/index.php', '/ui'])
          : // The API is reached with the key only.
            opnsenseProxy(mode, ['/api'], { useApiKey: true }),
    },
  }
})
