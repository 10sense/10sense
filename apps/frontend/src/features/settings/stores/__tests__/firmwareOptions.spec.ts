import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson } from '@/lib/api'
import { useFirmwareOptionsStore } from '../updates/firmwareOptions'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

const options = {
  families: { '': 'Community' },
  flavours: { '': '(default)' },
  mirrors: {
    '': '(default)',
    'https://pkg.opnsense.org': 'OPNsense (HTTPS, Amsterdam, NL)',
    'http://mirror.marwan.ma/opnsense/': 'MARWAN (HTTP, Rabat, MA)',
    'https://mirror.example.invalid/opnsense': 'Short',
    'https://mirror.example.invalid/opnsense/eu': 'Longer',
  },
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(options)
})

describe('firmware options store', () => {
  it('reads the options once', async () => {
    const store = useFirmwareOptionsStore()
    await store.load()
    await store.load()
    expect(getJson).toHaveBeenCalledExactlyOnceWith('/core/firmware/get_options')
  })

  it('names the listed mirror that a repository URL is on', async () => {
    const store = useFirmwareOptionsStore()
    await store.load()
    expect(store.mirrorName('https://pkg.opnsense.org/FreeBSD:15:amd64/26.7')).toBe(
      'OPNsense (HTTPS, Amsterdam, NL)'
    )
    // A listed URL with a trailing slash.
    expect(store.mirrorName('http://mirror.marwan.ma/opnsense/FreeBSD:15')).toBe(
      'MARWAN (HTTP, Rabat, MA)'
    )
    // The longest match, and no match on a mere prefix of a name.
    expect(store.mirrorName('https://mirror.example.invalid/opnsense/eu/FreeBSD')).toBe('Longer')
    expect(store.mirrorName('https://pkg.opnsense.org.evil.invalid/x')).toBe('')
  })

  it('names no mirror of its own, and none when the options could not be read', async () => {
    vi.mocked(getJson).mockRejectedValueOnce(new Error('offline'))
    const store = useFirmwareOptionsStore()
    await store.load()
    expect(store.mirrorName('https://pkg.opnsense.org/FreeBSD')).toBe('')
    await store.load()
    expect(store.mirrorName('https://own.invalid/FreeBSD')).toBe('')
  })
})
