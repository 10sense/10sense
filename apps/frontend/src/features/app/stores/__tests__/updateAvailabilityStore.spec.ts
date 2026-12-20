import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import none from '@/tests/fixtures/settings/core-firmware-status.json'
import updates from '@/tests/fixtures/settings/core-firmware-status.handmade.json'
import { useFirmwareStatusStore } from '@/features/settings/updates/stores/firmwareStatus'
import { useFirmwareJobStore } from '@/features/settings/updates/stores/job'
import { useUpdateAvailabilityStore } from '../updateAvailabilityStore'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

beforeEach(() => {
  setActivePinia(createPinia())
  bus.all.clear()
  vi.mocked(getJson).mockReset()
  vi.mocked(postJson).mockReset()
})

/** No check result, and a release list that knows no newer release. */
const unchecked = { ...none, product: { ...none.product, product_latest: '26.7.7' } }

describe('useUpdateAvailabilityStore', () => {
  it('has nothing available before the first answer', () => {
    expect(useUpdateAvailabilityStore().availability).toEqual({ kind: 'none', version: '' })
  })

  it('reads the update status without waiting through an outage', async () => {
    vi.mocked(getJson).mockResolvedValue(updates)
    const store = useUpdateAvailabilityStore()
    await store.poll()
    expect(getJson).toHaveBeenCalledExactlyOnceWith('/core/firmware/status', undefined, undefined, {
      retry: false,
    })
    expect(store.availability.kind).toBe('updates')
  })

  it('keeps what it showed, quietly, when a read fails or the answer is not one', async () => {
    const notify = vi.fn()
    bus.on('notify', notify)
    vi.mocked(getJson).mockResolvedValue(updates)
    const store = useUpdateAvailabilityStore()
    await store.poll()
    const shown = store.availability

    vi.mocked(getJson).mockRejectedValue(new Error('Network Error'))
    await expect(store.poll()).resolves.toBeUndefined()
    vi.mocked(getJson).mockResolvedValue({ unexpected: true })
    await store.poll()
    expect(store.availability).toBe(shown)
    expect(notify).not.toHaveBeenCalled()
  })

  it('changes what is available when the firewall answers', async () => {
    vi.mocked(getJson).mockResolvedValue(updates)
    const store = useUpdateAvailabilityStore()
    await store.poll()
    vi.mocked(getJson).mockResolvedValue(none)
    await store.poll()
    expect(store.availability).toEqual({ kind: 'release', version: '26.7.10' })
  })

  it('sends one read at a time', async () => {
    let answer!: (value: unknown) => void
    vi.mocked(getJson).mockImplementation(() => new Promise((resolve) => (answer = resolve)))
    const store = useUpdateAvailabilityStore()
    const first = store.poll()
    const second = store.poll()
    expect(getJson).toHaveBeenCalledOnce()
    answer(updates)
    await Promise.all([first, second])
    expect(store.availability.kind).toBe('updates')
  })

  it('keeps what is available while a firmware job runs', async () => {
    vi.mocked(getJson).mockResolvedValue(updates)
    const store = useUpdateAvailabilityStore()
    await store.poll()
    const shown = store.availability

    const job = useFirmwareJobStore()
    for (const status of ['running', 'rebooting'] as const) {
      job.$patch({ status })
      // What a check that has just started leaves: no result.
      vi.mocked(getJson).mockResolvedValue(none)
      await store.poll()
      expect(store.availability).toBe(shown)
    }
  })

  it('drops a read that began before a firmware job ended, and reads afresh', async () => {
    vi.mocked(getJson).mockResolvedValue(updates)
    const store = useUpdateAvailabilityStore()
    await store.poll()
    const job = useFirmwareJobStore()
    job.$patch({ status: 'running' })

    let answerOld!: (value: unknown) => void
    vi.mocked(getJson).mockImplementationOnce(() => new Promise((resolve) => (answerOld = resolve)))
    const old = store.poll()
    job.$patch({ status: 'done' })
    // The job's end asks again: a new read, not the one under way.
    const after = {
      ...none,
      product: { ...none.product, product_check: { last_check: 'now' }, product_latest: '26.7.7' },
    }
    vi.mocked(getJson).mockResolvedValue(after)
    const fresh = store.poll()
    expect(fresh).not.toBe(old)
    await fresh
    expect(store.availability).toEqual({ kind: 'none', version: '' })

    answerOld(updates)
    await old
    expect(store.availability).toEqual({ kind: 'none', version: '' })
  })

  describe('the release list', () => {
    const REFRESH = ['/tensense/firmware/release', {}, undefined, { retry: false, timeout: 75_000 }]

    it('asks the firewall once to refresh it, and reads again when it did', async () => {
      vi.mocked(getJson).mockResolvedValueOnce(unchecked).mockResolvedValue(none)
      vi.mocked(postJson).mockResolvedValue({ result: 'fetched', latest: '26.7.10' })
      const store = useUpdateAvailabilityStore()
      await store.poll()
      expect(postJson).toHaveBeenCalledExactlyOnceWith(...REFRESH)
      await vi.waitFor(() => expect(getJson).toHaveBeenCalledTimes(2))
      await vi.waitFor(() =>
        expect(store.availability).toEqual({ kind: 'release', version: '26.7.10' })
      )

      await store.poll()
      expect(postJson).toHaveBeenCalledOnce()
    })

    it.each(['fresh', 'busy', 'failed'])(
      'reads nothing more when it answers %s',
      async (result) => {
        vi.mocked(getJson).mockResolvedValue(unchecked)
        vi.mocked(postJson).mockResolvedValue({ result })
        const store = useUpdateAvailabilityStore()
        await store.poll()
        await vi.waitFor(() => expect(postJson).toHaveBeenCalledOnce())
        await Promise.resolve()
        expect(getJson).toHaveBeenCalledOnce()
        expect(store.availability).toEqual({ kind: 'unchecked', version: '' })
      }
    )

    it('does not ask when the first answer already offers something', async () => {
      vi.mocked(getJson).mockResolvedValueOnce(updates).mockResolvedValue(unchecked)
      const store = useUpdateAvailabilityStore()
      await store.poll()
      await store.poll()
      expect(postJson).not.toHaveBeenCalled()
    })

    it('asks after the first answer, not after a read that failed', async () => {
      vi.mocked(getJson)
        .mockRejectedValueOnce(new Error('Network Error'))
        .mockResolvedValue(unchecked)
      vi.mocked(postJson).mockResolvedValue({ result: 'fresh' })
      const store = useUpdateAvailabilityStore()
      await store.poll()
      expect(postJson).not.toHaveBeenCalled()
      await store.poll()
      expect(postJson).toHaveBeenCalledExactlyOnceWith(...REFRESH)
    })

    it('stays quiet when the firewall has no such endpoint', async () => {
      const notify = vi.fn()
      bus.on('notify', notify)
      vi.mocked(getJson).mockResolvedValue(unchecked)
      vi.mocked(postJson).mockRejectedValue(new Error('Request failed with status code 404'))
      const store = useUpdateAvailabilityStore()
      await store.poll()
      await vi.waitFor(() => expect(postJson).toHaveBeenCalledOnce())
      expect(store.availability).toEqual({ kind: 'unchecked', version: '' })
      expect(notify).not.toHaveBeenCalled()
    })
  })

  it('leaves the Updates page alone', async () => {
    vi.mocked(getJson).mockImplementation(() => new Promise(() => {}))
    const page = useFirmwareStatusStore()
    void useUpdateAvailabilityStore().poll()
    expect(page.loading).toBe(false)
    expect(page.status).toBeNull()
  })
})
