import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, type AxiosResponse } from 'axios'
import { getJson, postJson } from '@/lib/api'
import { rendered } from '@/tests/messages'
import fixture from '@/tests/fixtures/settings/core-firmware-info-plugins.handmade.json'
import detailsFixture from '@/tests/fixtures/settings/core-firmware-details.json'
import { FirmwareDetailsSchema } from '@shared/zod/settings/updates/firmwareDetails.dto'
import { useFirmwareInfoStore, type FirmwarePlugin } from '../updates/firmwareInfo'
import { isAddressablePackageName } from '../updates/packageName'
import { usePluginDetailsStore } from '../updates/pluginDetails'
import { usePluginFilterStore } from '../updates/pluginFilter'
import { hasUnknownOrigin, isOffered, isThirdParty, pluginState } from '../updates/pluginState'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

const httpError = (status: number) =>
  new AxiosError('no', String(status), undefined, undefined, { status, data: '' } as AxiosResponse)

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => (resolve = res))
  return { promise, resolve }
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(fixture)
  vi.mocked(postJson).mockReset().mockResolvedValue(detailsFixture)
})

const plugin = (over: Partial<FirmwarePlugin>): FirmwarePlugin => ({
  name: 'os-x',
  version: '1',
  comment: '',
  size: '',
  locked: false,
  automatic: false,
  license: '',
  repository: 'OPNsense',
  origin: '',
  provided: true,
  installed: false,
  path: '',
  configured: false,
  tier: '1',
  ...over,
})

describe('details schema', () => {
  it('parses the capture', () => {
    expect(FirmwareDetailsSchema.parse(detailsFixture)).toBe(detailsFixture.details)
  })

  it('reads the empty array of a firewall without details as none', () => {
    expect(FirmwareDetailsSchema.parse([])).toBeNull()
  })

  it('refuses anything else', () => {
    expect(FirmwareDetailsSchema.safeParse({ details: 1 }).success).toBe(false)
    expect(FirmwareDetailsSchema.safeParse('x').success).toBe(false)
  })
})

describe('plugin state', () => {
  it.each([
    [{ installed: false, configured: false }, 'available'],
    [{ installed: false, configured: true, provided: false }, 'missing'],
    [{ installed: true, configured: false }, 'misconfigured'],
    [{ installed: true, configured: true, provided: false }, 'orphaned'],
    [{ installed: true, configured: true, provided: true }, 'installed'],
  ] as const)('%j is %s', (row, state) => {
    expect(pluginState(plugin(row), true)).toBe(state)
  })

  it('does not call an installed plugin orphaned while no plugin is offered at all', () => {
    // The firewall could not reach its mirror: `provided` is "0" for everything.
    const row = plugin({ installed: true, configured: true, provided: false })
    expect(pluginState(row, false)).toBe('installed')
    expect(isOffered([row])).toBe(false)
    expect(isOffered([row, plugin({ provided: true })])).toBe(true)
  })

  it('asks for the word of the user for every repository but OPNsense', () => {
    expect(isThirdParty(plugin({ repository: 'OPNsense' }))).toBe(false)
    expect(isThirdParty(plugin({ repository: 'SunnyValley' }))).toBe(true)
    expect(isThirdParty(plugin({ repository: 'SampleVendor' }))).toBe(true)
    // An unknown origin is asked too: the word is the firewall's, in its language.
    expect(isThirdParty(plugin({ repository: 'N/A' }))).toBe(true)
    expect(isThirdParty(plugin({ repository: '' }))).toBe(true)
  })

  it('knows an origin only for a plugin that is installed or that a repository offers', () => {
    expect(hasUnknownOrigin(plugin({ installed: false, provided: false, repository: 'N/A' }))).toBe(
      true
    )
    expect(hasUnknownOrigin(plugin({ installed: false, provided: true }))).toBe(false)
    expect(hasUnknownOrigin(plugin({ installed: true, provided: false }))).toBe(false)
  })

  it('knows the names the firewall can address', () => {
    expect(isAddressablePackageName('os-acme-client')).toBe(true)
    expect(isAddressablePackageName('py311-x.y_z')).toBe(true)
    expect(isAddressablePackageName('libc++')).toBe(false)
    expect(isAddressablePackageName('a b')).toBe(false)
    expect(isAddressablePackageName('')).toBe(false)
  })
})

describe('plugin filter', () => {
  async function loaded() {
    await useFirmwareInfoStore().load()
    return usePluginFilterStore()
  }
  const names = (filter: ReturnType<typeof usePluginFilterStore>) =>
    filter.filtered.map(({ name }) => name)

  it('lists every plugin, in the firewall order, until it is told otherwise', async () => {
    const filter = await loaded()
    expect(filter.isActive).toBe(false)
    expect(names(filter)).toEqual([
      'os-frr',
      'os-restored',
      'os-restored-vendor',
      'os-misconfigured',
      'os-orphan',
      'os-wireguard',
      'os-acme-client',
      'os-sample-vendor',
    ])
  })

  it('offers the tiers that are there, and the empty one last', async () => {
    const filter = await loaded()
    expect(filter.tiers).toEqual(['1', '2', '3', '4', ''])
  })

  it('filters by tier, and by an empty tier', async () => {
    const filter = await loaded()
    filter.tier = '4'
    expect(names(filter)).toEqual(['os-frr', 'os-restored-vendor', 'os-orphan', 'os-sample-vendor'])
    filter.tier = ''
    expect(names(filter)).toEqual(['os-misconfigured'])
    expect(filter.isActive).toBe(true)
  })

  it('filters by whether the plugin is installed: a missing one is not', async () => {
    const filter = await loaded()
    filter.installed = 'installed'
    expect(names(filter)).toEqual(['os-misconfigured', 'os-orphan', 'os-wireguard'])
    filter.installed = 'not_installed'
    expect(names(filter)).toEqual([
      'os-frr',
      'os-restored',
      'os-restored-vendor',
      'os-acme-client',
      'os-sample-vendor',
    ])
  })

  it('counts each choice given the other filter', async () => {
    const filter = await loaded()
    expect(filter.allTiersCount).toBe(8)
    expect(Object.fromEntries(filter.tierCounts)).toEqual({
      '1': 1,
      '2': 1,
      '3': 1,
      '4': 4,
      '': 1,
    })
    expect(filter.installedCounts).toEqual({ all: 8, installed: 3, not_installed: 5 })

    filter.installed = 'installed'
    expect(filter.allTiersCount).toBe(3)
    expect(Object.fromEntries(filter.tierCounts)).toEqual({ '2': 1, '4': 1, '': 1 })
    filter.installed = 'all'
    filter.tier = '4'
    expect(filter.installedCounts).toEqual({ all: 4, installed: 1, not_installed: 3 })
  })

  it('keeps a chosen tier that is no longer there among the choices, and clears', async () => {
    const filter = await loaded()
    filter.tier = '9'
    expect(filter.tiers).toContain('9')
    expect(names(filter)).toEqual([])
    filter.installed = 'installed'
    filter.clear()
    expect(filter.tier).toBeNull()
    expect(filter.installed).toBe('all')
    expect(filter.isActive).toBe(false)
  })
})

describe('plugin details store', () => {
  it('posts for the plugin and keeps the text', async () => {
    const details = usePluginDetailsStore()
    await details.load('os-wireguard')
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/firmware/details/{package}',
      {},
      { package: 'os-wireguard' }
    )
    expect(details.text).toBe(detailsFixture.details)
    expect(details.hasNone).toBe(false)
    expect(details.error).toBeNull()
  })

  it('says that there are none when the firewall has none', async () => {
    vi.mocked(postJson).mockResolvedValue([])
    const details = usePluginDetailsStore()
    await details.load('os-frr')
    expect(details.text).toBeNull()
    expect(details.hasNone).toBe(true)
  })

  it('keeps the failure as a message, and a later load clears it', async () => {
    vi.mocked(postJson).mockRejectedValueOnce(httpError(500))
    const details = usePluginDetailsStore()
    await details.load('os-wireguard')
    expect(rendered(details.error)).toContain('Could not load the plugin details.')
    expect(details.hasNone).toBe(false)
    await details.load('os-wireguard')
    expect(details.error).toBeNull()
    expect(details.text).not.toBeNull()
  })

  it('lets the newest call win', async () => {
    const first = deferred<unknown>()
    vi.mocked(postJson).mockReturnValueOnce(first.promise as never)
    const details = usePluginDetailsStore()
    const slow = details.load('os-a')
    await details.load('os-b')
    first.resolve({ details: 'late' })
    await slow
    expect(details.name).toBe('os-b')
    expect(details.text).toBe(detailsFixture.details)
    expect(details.loading).toBe(false)
  })
})
