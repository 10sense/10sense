import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, type AxiosResponse } from 'axios'
import { bus } from '@/lib/bus'
import { deleteInstance, instanceStatus, listInstances } from '@/lib/multiadminApi'
import { reloadTo } from '@/lib/reload'
import { useInstanceStore } from '../instanceStore'

vi.mock('@/lib/multiadminApi', () => ({
  listInstances: vi.fn(),
  deleteInstance: vi.fn(),
  instanceStatus: vi.fn(),
}))
vi.mock('@/lib/reload', () => ({ reloadTo: vi.fn() }))

const KEY = '10sense.instance'
const fw = (id: string, enabled = true) => ({ id, name: id, url: `https://${id}`, enabled })

function store(selected?: string) {
  if (selected) sessionStorage.setItem(KEY, selected)
  setActivePinia(createPinia())
  return useInstanceStore()
}

beforeEach(() => {
  vi.resetAllMocks()
  bus.all.clear()
  vi.mocked(listInstances).mockResolvedValue([fw('a'), fw('b'), fw('off', false)])
})

describe('instance store', () => {
  it('connect saves the id and reloads', () => {
    const s = store()
    s.connect('b')
    expect(s.currentId).toBe('b')
    expect(sessionStorage.getItem(KEY)).toBe('b')
    expect(reloadTo).toHaveBeenCalledWith('/dashboard')
  })

  it('knows the current and enabled instances', async () => {
    const s = store('a')
    await s.ensureLoaded()
    expect(s.current?.id).toBe('a')
    expect(s.enabled.map((i) => i.id)).toEqual(['a', 'b'])
  })

  it.each([
    ['was removed', 'gone'],
    ['was disabled', 'off'],
  ])('clears a selection that %s', async (_, id) => {
    const s = store(id)
    await s.ensureLoaded()
    expect(s.currentId).toBeNull()
    expect(sessionStorage.getItem(KEY)).toBeNull()
  })

  it('clears the selection on instance:lost', () => {
    const s = store('a')
    bus.emit('instance:lost')
    expect(s.currentId).toBeNull()
  })

  it('keeps the selection when the list fails to load', async () => {
    vi.mocked(listInstances).mockRejectedValue(new Error('down'))
    const s = store('a')
    await s.ensureLoaded()
    expect(s.currentId).toBe('a')
    expect(s.list.error).not.toBeNull()
  })

  it('loads once, and retries after a failure', async () => {
    vi.mocked(listInstances).mockRejectedValueOnce(new Error('down'))
    const s = store()
    await s.ensureLoaded()
    await Promise.all([s.ensureLoaded(), s.ensureLoaded()])
    await s.ensureLoaded()
    expect(listInstances).toHaveBeenCalledTimes(2)
  })

  it('asks again after a reload that failed', async () => {
    const s = store()
    await s.ensureLoaded()
    vi.mocked(listInstances).mockRejectedValueOnce(new Error('down'))
    await s.list.load()
    await s.ensureLoaded()
    expect(listInstances).toHaveBeenCalledTimes(3)
    expect(s.list.error).toBeNull()
  })

  it('checks the status of enabled instances only', async () => {
    vi.mocked(instanceStatus).mockImplementation(async (id) => {
      if (id === 'b') throw new Error('backend down')
      return { status: 'online' }
    })
    const s = store()
    await s.ensureLoaded()
    await s.refreshStatuses()
    expect(vi.mocked(instanceStatus).mock.calls.map(([id]) => id)).toEqual(['a', 'b'])
    expect(s.statuses).toEqual({ a: 'online' })
  })

  it('removing the current instance clears the selection', async () => {
    const s = store('a')
    await s.ensureLoaded()
    expect(await s.remove('a')).toBe(true)
    expect(deleteInstance).toHaveBeenCalledWith('a')
    expect(s.currentId).toBeNull()
    expect(listInstances).toHaveBeenCalledTimes(2)
  })

  const refusal = (code: string) =>
    new AxiosError('refused', undefined, undefined, null, {
      status: 404,
      data: { code, errorMessage: 'English from the backend' },
    } as AxiosResponse)

  it('explains a failed removal from the error code', async () => {
    const notify = vi.fn()
    bus.on('notify', notify)
    vi.mocked(deleteInstance).mockRejectedValue(refusal('instance_not_found'))
    await store().remove('a')
    expect(notify).toHaveBeenCalledWith({
      severity: 'danger',
      message: [
        { key: 'multiadmin.errors.remove' },
        { key: 'multiadmin.errors.instance_not_found', params: { detail: '' } },
      ],
    })
  })

  it('explains a failed load from the error code', async () => {
    vi.mocked(listInstances).mockRejectedValue(refusal('internal'))
    const s = store()
    await s.ensureLoaded()
    expect(s.list.error).toEqual([
      { key: 'multiadmin.errors.load' },
      { key: 'multiadmin.errors.internal', params: { detail: '' } },
    ])
  })

  it('keeps the selection and says so when removing fails', async () => {
    const notify = vi.fn()
    bus.on('notify', notify)
    vi.mocked(deleteInstance).mockRejectedValue(new Error('down'))
    const s = store('a')
    expect(await s.remove('a')).toBe(false)
    expect(s.currentId).toBe('a')
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
  })
})
