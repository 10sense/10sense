import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, type AxiosResponse } from 'axios'
import { getJson, postJson } from '@/lib/api'
import { rendered } from '@/tests/messages'
import fixture from '@/tests/fixtures/settings/core-firmware-info.handmade.json'
import licenseFixture from '@/tests/fixtures/settings/core-firmware-license.json'
import {
  FirmwareInfoSchema,
  FirmwareLicenseSchema,
} from '@shared/zod/settings/updates/firmwareInfo.dto'
import { releaseOf, useFirmwareInfoStore } from '../updates/firmwareInfo'
import { useFirmwareJobStore } from '../updates/job'
import { usePackageFilterStore } from '../updates/packageFilter'
import { usePackageLicenseStore } from '../updates/packageLicense'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

const httpError = (status: number) =>
  new AxiosError('no', String(status), undefined, undefined, { status, data: '' } as AxiosResponse)

/** Lets a test settle the request itself. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => ((resolve = res), (reject = rej)))
  return { promise, resolve, reject }
}

/** The callback the info store gave the job store, to be called when a job ends. */
function captureJobEnd() {
  const job = useFirmwareJobStore()
  let finished: () => void = () => {}
  vi.spyOn(job, 'onFinished').mockImplementation((callback) => {
    finished = callback
    return () => {}
  })
  return () => finished()
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(fixture)
  vi.mocked(postJson).mockReset().mockResolvedValue({ license: 'MIT license' })
})

describe('firmware info schemas', () => {
  it('parse the answer', () => {
    const info = FirmwareInfoSchema.parse(fixture)
    expect(info.package).toHaveLength(6)
    expect(info.plugin).toHaveLength(2)
    expect(info.changelog).toEqual([{ series: '26.1', version: '26.1.2', date: '2026-02-11' }])
  })

  it('drop a row without a name and read odd values as empty', () => {
    const info = FirmwareInfoSchema.parse({
      package: [{ name: 'a', version: 12, flatsize: null }, { version: '1' }, 'x', null],
    })
    expect(info.package).toHaveLength(1)
    expect(info.package[0]).toMatchObject({ name: 'a', version: '12', flatsize: '' })
  })

  it('read the license text, or none for an empty array', () => {
    expect(FirmwareLicenseSchema.parse({ license: 'MIT' })).toBe('MIT')
    expect(FirmwareLicenseSchema.parse(licenseFixture)).toBeNull()
  })
})

describe('useFirmwareInfoStore', () => {
  it('normalizes the packages and keeps the product, plugins and changelog', async () => {
    const store = useFirmwareInfoStore()
    await store.load()
    expect(getJson).toHaveBeenCalledWith('/core/firmware/info', undefined, undefined, {
      timeout: expect.any(Number),
    })
    expect(store.productId).toBe('opnsense')
    expect(store.productVersion).toBe('26.1.2')
    expect(store.packages).toHaveLength(6)
    // The sets come from the local query only: no repository lists them, and they hold no "automatic".
    expect(store.packages[0]).toMatchObject({
      name: 'base',
      size: '720.4MiB',
      locked: true,
      installed: true,
      provided: false,
      automatic: false,
      configured: false,
    })
    // An unlocked package reads "N/A", not "0".
    expect(store.packages.find((p) => p.name === 'curl')).toMatchObject({
      locked: false,
      provided: true,
    })
    // "N/A" is not installed.
    expect(store.packages.find((p) => p.name === 'openssl')).toMatchObject({
      installed: false,
      locked: false,
    })
    expect(store.plugins[0]).toMatchObject({ name: 'os-acme-client', tier: '3' })
    expect(store.plugins[1]).toMatchObject({ name: 'os-orphan', tier: '' })
    expect(store.changelog).toHaveLength(1)
    expect(store.product.product_name).toBe('OPNsense')
    expect(store.installedPackages.map((p) => p.name)).toEqual(['base', 'curl', 'kernel', 'libc++'])
  })

  it('loads once, and shares a load that runs', async () => {
    const store = useFirmwareInfoStore()
    await Promise.all([store.load(), store.load()])
    await store.load()
    expect(getJson).toHaveBeenCalledTimes(1)
    expect(store.isLoaded).toBe(true)
  })

  it('reloads on request', async () => {
    const store = useFirmwareInfoStore()
    await store.load()
    await store.reload()
    expect(getJson).toHaveBeenCalledTimes(2)
  })

  it('asks again after the load that runs when a reload is requested meanwhile', async () => {
    const first = deferred<unknown>()
    vi.mocked(getJson).mockReturnValueOnce(first.promise)
    const store = useFirmwareInfoStore()
    const loading = store.load()
    const reloading = store.reload()
    first.resolve({ ...fixture, product_version: 'old' })
    await Promise.all([loading, reloading])
    expect(getJson).toHaveBeenCalledTimes(2)
    // The answer of the second request stands.
    expect(store.productVersion).toBe('26.1.2')
  })

  it('reloads when a job ends, once something has loaded it', async () => {
    const jobEnds = captureJobEnd()
    const store = useFirmwareInfoStore()
    jobEnds()
    await Promise.resolve()
    expect(getJson).not.toHaveBeenCalled()
    await store.load()
    jobEnds()
    await vi.waitFor(() => expect(getJson).toHaveBeenCalledTimes(2))
  })

  it('reloads when a job ends while the first load runs, as that answer may predate it', async () => {
    const jobEnds = captureJobEnd()
    const first = deferred<unknown>()
    vi.mocked(getJson).mockReturnValueOnce(first.promise)
    const store = useFirmwareInfoStore()
    const loading = store.load()
    jobEnds()
    first.resolve({ ...fixture, product_version: 'old' })
    await loading
    await vi.waitFor(() => expect(getJson).toHaveBeenCalledTimes(2))
    await vi.waitFor(() => expect(store.productVersion).toBe('26.1.2'))
  })

  it('reloads when a job ends after the first load failed', async () => {
    const jobEnds = captureJobEnd()
    vi.mocked(getJson).mockRejectedValueOnce(httpError(500))
    const store = useFirmwareInfoStore()
    await store.load()
    jobEnds()
    await vi.waitFor(() => expect(store.isLoaded).toBe(true))
    expect(store.error).toBeNull()
  })

  it('says why a load failed, and loads again with load()', async () => {
    vi.mocked(getJson).mockRejectedValueOnce(httpError(500))
    const store = useFirmwareInfoStore()
    await store.load()
    expect(rendered(store.error)).toContain('Could not load the package information.')
    expect(store.isLoaded).toBe(false)
    expect(store.loading).toBe(false)
    await store.load()
    expect(store.error).toBeNull()
    expect(store.isLoaded).toBe(true)
  })

  it('keeps what it has when a reload fails', async () => {
    const store = useFirmwareInfoStore()
    await store.load()
    vi.mocked(getJson).mockRejectedValueOnce(httpError(403))
    await store.reload()
    expect(store.packages).toHaveLength(6)
    expect(rendered(store.error)).toContain('privilege')
  })

  it('does not fail for an answer without plugins and changelog', async () => {
    vi.mocked(getJson).mockResolvedValue({ package: [] })
    const store = useFirmwareInfoStore()
    await store.load()
    expect(store.error).toBeNull()
    expect(store.plugins).toEqual([])
    expect(store.productId).toBe('')
  })
})

describe('usePackageFilterStore', () => {
  it('lists the installed packages, and narrows them by every word', async () => {
    const info = useFirmwareInfoStore()
    await info.load()
    const filter = usePackageFilterStore()
    expect(filter.isActive).toBe(false)
    expect(filter.filtered.map((p) => p.name)).toEqual(['base', 'curl', 'kernel', 'libc++'])
    filter.text = ' CURL  transferring '
    expect(filter.isActive).toBe(true)
    expect(filter.filtered.map((p) => p.name)).toEqual(['curl'])
    filter.text = 'openssl'
    expect(filter.filtered).toEqual([])
  })
})

describe('usePackageLicenseStore', () => {
  it('loads the text of a package', async () => {
    const store = usePackageLicenseStore()
    await store.load('curl')
    expect(postJson).toHaveBeenCalledWith(
      '/core/firmware/license/{package}',
      {},
      { package: 'curl' }
    )
    expect(store.text).toBe('MIT license')
    expect(store.hasNone).toBe(false)
  })

  it('knows a package without a license file', async () => {
    vi.mocked(postJson).mockResolvedValue([])
    const store = usePackageLicenseStore()
    await store.load('kernel')
    expect(store.text).toBeNull()
    expect(store.hasNone).toBe(true)
    expect(store.error).toBeNull()
  })

  it('says that it failed, and tries again', async () => {
    vi.mocked(postJson).mockRejectedValueOnce(httpError(500))
    const store = usePackageLicenseStore()
    await store.load('curl')
    expect(rendered(store.error)).toContain('Could not load the license.')
    expect(store.hasNone).toBe(false)
    await store.load('curl')
    expect(store.error).toBeNull()
    expect(store.text).toBe('MIT license')
  })

  it('ignores the answer of a package that is no longer shown', async () => {
    const first = deferred<unknown>()
    vi.mocked(postJson).mockReturnValueOnce(first.promise)
    const store = usePackageLicenseStore()
    const slow = store.load('base')
    await store.load('curl')
    first.resolve({ license: 'BSD' })
    await slow
    expect(store.text).toBe('MIT license')
    expect(store.name).toBe('curl')
  })

  it('does not show the license of the previous package while loading', async () => {
    const store = usePackageLicenseStore()
    await store.load('curl')
    const next = deferred<unknown>()
    vi.mocked(postJson).mockReturnValueOnce(next.promise)
    const loading = store.load('base')
    expect(store.text).toBeNull()
    expect(store.loading).toBe(true)
    next.resolve({ license: 'BSD' })
    await loading
  })
})

describe('releaseOf', () => {
  const listed = ['26.7.11', '26.7.1', '26.7']

  it('takes a listed version as it is', () => {
    expect(releaseOf('26.7.11', listed)).toBe('26.7.11')
  })

  it('takes the release that a patch patches, or names with .0', () => {
    expect(releaseOf('26.7.11p1', listed)).toBe('26.7.11')
    expect(releaseOf('26.7.11_2', listed)).toBe('26.7.11')
    expect(releaseOf('26.7_1', listed)).toBe('26.7')
    expect(releaseOf('26.7.0', listed)).toBe('26.7')
  })

  it('keeps a version it cannot place', () => {
    expect(releaseOf('26.7.12', listed)).toBe('26.7.12')
    expect(releaseOf('26.0.7', listed)).toBe('26.0.7')
    expect(releaseOf('', listed)).toBe('')
  })
})
