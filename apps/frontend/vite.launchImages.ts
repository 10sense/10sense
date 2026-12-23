import type { Plugin } from 'vite'
import images from './launch-images.json' with { type: 'json' }

/**
 * Adds the tags of the images iOS shows while the installed app starts. iOS needs one per
 * screen size, too many to keep in index.html; `pnpm pwa-assets` makes the images and the list.
 */
export function launchImages(): Plugin {
  return {
    name: '10sense:launch-images',
    transformIndexHtml: {
      // Before Vite's own pass over the page, which puts `base` in front of the paths.
      order: 'pre',
      handler: () =>
        images.map(({ file, media }) => ({
          tag: 'link',
          attrs: { rel: 'apple-touch-startup-image', media, href: `/launch/${file}` },
          injectTo: 'head',
        })),
    },
  }
}
