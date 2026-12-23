import { describe, expect, it } from 'vitest'
import { createVuetify } from 'vuetify'
import { vuetifyOptions } from '@/plugins/vuetify'
import { shellTints, tintColors } from '../shellTints'

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) =>
    v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4
  )
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
/** The WCAG contrast of two colours. */
function contrast(a: number[], b: number[]) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light! + 0.05) / (dark! + 0.05)
}

const themes = createVuetify(vuetifyOptions()).theme.computedThemes.value

describe.each(['light', 'dark'])('tints of the %s theme', (name) => {
  const color = (key: string) => channels(String(themes[name]!.colors[key]))

  it.each(shellTints)('%s: text is readable, also at medium emphasis', (tint) => {
    const { bar, panel } = tintColors(tint)
    for (const surface of [bar, panel]) {
      const back = color(surface)
      const text = channels(name === 'dark' ? '#FFFFFF' : '#000000')
      const medium = text.map((v, i) => v * 0.6 + back[i]! * 0.4)
      expect(contrast(medium, back)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it.each(shellTints)('%s: the status colours still show on the top bar', (tint) => {
    for (const status of ['success', 'warning', 'error']) {
      const today = contrast(color(status), color('surface-light'))
      expect(contrast(color(status), color(tintColors(tint).bar))).toBeGreaterThanOrEqual(
        Math.min(3, today)
      )
    }
  })

  it.each(shellTints)('%s: coloured text is readable on the page', (tint) => {
    for (const text of ['primary', 'success', 'warning', 'error', 'info']) {
      expect(contrast(color(text), color(tintColors(tint).page))).toBeGreaterThanOrEqual(4.5)
    }
  })

  it.each(shellTints)('%s: its dot shows on a card', (tint) => {
    expect(contrast(color(tintColors(tint).full), color('surface'))).toBeGreaterThanOrEqual(3)
  })
})
