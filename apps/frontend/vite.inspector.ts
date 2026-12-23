import type { Plugin } from 'vite'

/** Adds src/dev/main.ts to the page, on the dev server only: see src/dev/inspectorUsage.ts. */
export function inspectorUsage(): Plugin {
  return {
    name: '10sense:inspector-usage',
    apply: 'serve',
    transformIndexHtml: () => [
      { tag: 'script', attrs: { type: 'module', src: '/src/dev/main.ts' }, injectTo: 'body' },
    ],
  }
}
