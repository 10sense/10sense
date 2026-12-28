// Draws the images of the installed app from apps/frontend/public/icons/icon.svg, the only
// one edited by hand. Run `pnpm pwa-assets` after changing it, and commit the result:
//   public/icons/*.png     the icons; app.webmanifest and index.html name them by hand
//   public/launch/*.png    what iOS shows while the installed app starts: one per screen
//                          size, orientation and theme
//   launch-images.json     their media queries, for the page's tags (vite.launchImages.ts)
//
// The first run downloads the generator's own Chrome build (into ~/.cache/puppeteer).
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateImages } from 'pwa-asset-generator'

const frontend = fileURLToPath(new URL('../apps/frontend', import.meta.url))
const icons = join(frontend, 'public/icons')
const launch = join(frontend, 'public/launch')
const source = join(icons, 'icon.svg')

// Always that build, not the machine's browser: the same images on every machine.
process.env.PAG_USE_LOCAL_REV = '1'

const common = {
  type: 'png',
  log: false,
  // The dev container has no sandbox for Chrome. It opens nothing but our own SVG.
  noSandbox: process.platform === 'linux',
}

const white = { background: '#ffffff' }

/**
 * The generator takes one background and padding per run, and each kind of icon needs its
 * own. Each run's options, and which of its files to keep under which name.
 *
 * The padding comes on top of icon.svg's own margin (the mark is 92% of its width). Both
 * paddings make the mark 60% of the width that is visible on the home screen.
 */
const iconRuns = [
  {
    options: { opaque: false, padding: '0' },
    keep: {
      'manifest-icon-192.png': 'icon-192.png',
      'manifest-icon-512.png': 'icon-512.png',
    },
  },
  {
    // Android wants a logo of 48 to 66dp, and its mask may show only a 72dp circle.
    // Chrome scales the icon to 82.5dp (its safe zone, 80%, to Android's, 66dp), so this
    // makes the mark 43dp wide: deliberately a little under, for more space around it.
    // https://developer.android.com/develop/ui/views/launch/icon_design_adaptive
    options: { ...white, padding: '21.65%' },
    keep: {
      'manifest-icon-192.png': 'maskable-192.png',
      'manifest-icon-512.png': 'maskable-512.png',
    },
  },
  {
    // iOS shows the whole square and only rounds its corners. The mark's corners stay inside
    // the outer circle of Apple's icon grid, 80% of the width.
    // https://developer.apple.com/design/human-interface-guidelines/app-icons
    options: { ...white, padding: '17.5%' },
    keep: { 'apple-icon-180.png': 'apple-touch-icon.png' },
  },
]

for (const { options, keep } of iconRuns) {
  const out = mkdtempSync(join(tmpdir(), 'pwa-icons-'))
  try {
    await generateImages(source, out, {
      ...common,
      ...options,
      iconOnly: true,
      // Leaves ".maskable" out of the file names; app.webmanifest says which are.
      maskable: false,
    })
    for (const [from, to] of Object.entries(keep)) {
      copyFileSync(join(out, from), join(icons, to))
      console.log(to)
    }
  } finally {
    rmSync(out, { recursive: true })
  }
}

/** The page's background in each theme (plugins/vuetify.ts), so the app does not flash in. */
const launchRuns = {
  light: { background: '#EEEEEE' },
  dark: { background: '#171717', darkMode: true },
}

// Emptied first: a screen size the generator no longer knows leaves no file behind.
rmSync(launch, { recursive: true, force: true })
mkdirSync(launch)
const images = []
for (const [scheme, options] of Object.entries(launchRuns)) {
  const { savedImages } = await generateImages(source, launch, {
    ...common,
    ...options,
    splashOnly: true,
    // The mark in the middle, a fifth of the screen's short side.
    padding: 'calc(50vh - 10vmin) calc(50vw - 10vmin)',
  })
  for (const { path, width, height, scaleFactor, orientation } of savedImages) {
    // iOS gives the device's size as held upright, in both orientations.
    const [short, long] = [width, height].sort((a, b) => a - b).map((px) => px / scaleFactor)
    images.push({
      file: basename(path),
      // The generator's own query, but one that names the light scheme too: without it a
      // dark device matches two images.
      media: [
        `(prefers-color-scheme: ${scheme})`,
        `(device-width: ${short}px)`,
        `(device-height: ${long}px)`,
        `(-webkit-device-pixel-ratio: ${scaleFactor})`,
        `(orientation: ${orientation})`,
      ].join(' and '),
    })
  }
}
images.sort((a, b) => (a.file < b.file ? -1 : 1))
writeFileSync(join(frontend, 'launch-images.json'), `${JSON.stringify(images, null, 2)}\n`)
console.log(`${images.length} launch images`)
