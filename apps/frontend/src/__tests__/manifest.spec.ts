import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import launchImages from '../../launch-images.json'

// Vitest runs in apps/frontend.
const publicFile = (path: string) => readFileSync(resolve('public', path))

interface Icon {
  src: string
  sizes: string
  purpose: string
}
const manifest = JSON.parse(publicFile('app.webmanifest').toString()) as { icons: Icon[] }

/** A PNG's size, from its header. */
function pngSize(path: string): string {
  const png = publicFile(path)
  expect(png.toString('latin1', 1, 4)).toBe('PNG')
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`
}

describe('web app manifest', () => {
  it.each(manifest.icons)('$src has the size it states', ({ src, sizes }) => {
    expect(pngSize(src)).toBe(sizes)
  })

  it.each(['any', 'maskable'])('has the sizes Chromium installs with, purpose %s', (purpose) => {
    const sizes = manifest.icons.filter((icon) => icon.purpose === purpose).map((i) => i.sizes)
    expect(sizes).toEqual(['192x192', '512x512'])
  })

  it('index.html links the manifest and icons that exist', () => {
    const page = new DOMParser().parseFromString(
      readFileSync(resolve('index.html')).toString(),
      'text/html'
    )
    const links = [...page.querySelectorAll('link')].map((link) => link.getAttribute('href') ?? '')
    expect(links).toContain('/app.webmanifest')
    for (const href of links) expect(publicFile(href.slice(1)).length).toBeGreaterThan(0)
  })
})

describe('iOS launch images', () => {
  it('lists every file, and no other', () => {
    expect(launchImages.map(({ file }) => file).sort()).toEqual(
      readdirSync(resolve('public/launch')).sort()
    )
  })

  it('each has the size, in pixels, of the screen it is for', () => {
    for (const { file, media } of launchImages) {
      const number = (feature: string) => Number(new RegExp(`${feature}: (\\d+)`).exec(media)?.[1])
      const scale = number('-webkit-device-pixel-ratio')
      const upright = [number('device-width') * scale, number('device-height') * scale]
      const size = media.includes('landscape') ? upright.reverse() : upright
      expect(pngSize(`launch/${file}`), file).toBe(size.join('x'))
    }
  })

  it('no two are for the same screen', () => {
    expect(new Set(launchImages.map(({ media }) => media)).size).toBe(launchImages.length)
  })
})
