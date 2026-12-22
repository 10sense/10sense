import { describe, expect, it } from 'vitest'
import { chartColors, slotColor, withOpacity, type VuetifyTheme } from '../theme'

const theme = (dark: boolean) =>
  ({
    dark,
    colors: {
      'on-surface': dark ? '#FFF' : '#000',
      surface: dark ? '#212121' : '#FFFFFF',
      'surface-light': dark ? '#424242' : '#EEEEEE',
      primary: '#1867C0',
      'data-1': '#1192e8',
      'data-2': '#8a3800',
      'data-14': '#012749',
    },
    variables: {
      'border-color': dark ? '#FFFFFF' : '#000000',
      'border-opacity': 0.12,
      'medium-emphasis-opacity': 0.6,
    },
  }) as unknown as VuetifyTheme

describe('withOpacity', () => {
  it('writes a hex colour as rgba', () => {
    expect(withOpacity('#1192e8', 0.5)).toBe('rgba(17, 146, 232, 0.5)')
  })

  it('reads the short form, as Vuetify keeps `on-surface`', () => {
    expect(withOpacity('#FFF', 0.7)).toBe('rgba(255, 255, 255, 0.7)')
    expect(withOpacity('#000', 0.6)).toBe('rgba(0, 0, 0, 0.6)')
  })
})

describe('slotColor', () => {
  it('is the data colour of the slot, starting over after the last', () => {
    expect(slotColor(theme(false), 2)).toBe('#8a3800')
    expect(slotColor(theme(false), 15)).toBe('#1192e8')
  })
})

describe('chartColors', () => {
  it('draws text, lines and the tooltip in the theme colours', () => {
    expect(chartColors(theme(false))).toEqual({
      text: 'rgba(0, 0, 0, 0.6)',
      border: 'rgba(0, 0, 0, 0.12)',
      tooltip: '#EEEEEE',
      onTooltip: '#000',
      surface: '#FFFFFF',
      track: '#EEEEEE',
    })
    expect(chartColors(theme(true))).toMatchObject({
      text: 'rgba(255, 255, 255, 0.6)',
      border: 'rgba(255, 255, 255, 0.12)',
    })
  })
})
