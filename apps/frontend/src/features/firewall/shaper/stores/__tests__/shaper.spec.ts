import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))
vi.mock('@/lib/api', () => api)

import { useShaperStore } from '../shaper'

const pipe = {
  uuid: 'p-1',
  enabled: '1',
  number: '1',
  bandwidth: '100',
  bandwidthMetric: 'Mbit',
  '%bandwidthMetric': 'Mbit/s',
  description: 'Download',
}

describe('shaper store', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('lists pipes, queues and rules with their listed fields', async () => {
    api.postSearch.mockImplementation(async (path: string) => ({
      rows: path.endsWith('search_pipes')
        ? [pipe]
        : path.endsWith('search_queues')
          ? [{ uuid: 'q-1', enabled: '0', pipe: 'p-1', '%pipe': 'Download' }]
          : [],
    }))
    const { pipes, queues } = useShaperStore()
    await Promise.all([pipes.list.load(), queues.list.load()])
    expect(api.postSearch).toHaveBeenCalledWith('/trafficshaper/settings/search_pipes')
    expect(pipes.list.rows).toEqual([
      {
        id: 'p-1',
        enabled: true,
        fields: expect.objectContaining({ '%bandwidthMetric': 'Mbit/s' }),
      },
    ])
    expect(queues.list.rows).toMatchObject([{ id: 'q-1', enabled: false }])
  })

  it('turns a record on or off, and leaves it to one apply for all three', async () => {
    api.postSearch.mockResolvedValue({ rows: [] })
    const { apply, rules } = useShaperStore()
    api.postJson.mockResolvedValueOnce({ result: 'Disabled', changed: true })
    expect(await rules.toggle.run('r-1', false)).toBe(true)
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/trafficshaper/settings/toggle_rule/{uuid}/{enabled}',
      {},
      { uuid: 'r-1', enabled: '0' }
    )
    expect(apply.pending).toBe(true)

    api.postJson.mockResolvedValueOnce({ status: 'ok' })
    await apply.apply()
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/trafficshaper/service/reconfigure',
      {},
      undefined,
      { timeout: 120_000 }
    )
  })

  it('reloads the lists shown after a change, as they show each other', async () => {
    api.postSearch.mockResolvedValue({ rows: [] })
    const { pipes, queues } = useShaperStore()
    await queues.list.load()
    api.postSearch.mockClear()
    api.postJson.mockResolvedValueOnce({ result: 'deleted' })
    expect(await pipes.removal.run('p-1', 'Download')).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith(
      '/trafficshaper/settings/del_pipe/{uuid}',
      {},
      {
        uuid: 'p-1',
      }
    )
    // Pipes, and the queues shown before; not the rules, never shown.
    expect(api.postSearch.mock.calls.map(([path]) => path).sort()).toEqual([
      '/trafficshaper/settings/search_pipes',
      '/trafficshaper/settings/search_queues',
    ])
  })

  it('imports pipes as CSV, reloads them, and leaves them to apply', async () => {
    api.postSearch.mockResolvedValue({ rows: [] })
    const { apply, pipes } = useShaperStore()
    await pipes.list.load()
    api.postSearch.mockResolvedValue({ rows: [pipe] })
    api.postJson.mockResolvedValueOnce({ inserted: 1, updated: 0, validations: [] })
    expect(await pipes.importCsv.run('a;b')).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith('/trafficshaper/settings/upload_pipes', {
      payload: 'a;b',
    })
    expect(pipes.list.rows).toHaveLength(1)
    expect(apply.pending).toBe(true)
  })

  it('resets: flushes and reloads ipfw, and says when ipfw did not answer OK', async () => {
    const { apply, reset } = useShaperStore()
    api.postJson.mockResolvedValueOnce({ status: 'OK' })
    expect(await reset.run()).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith('/trafficshaper/service/flushreload')
    expect(apply.pending).toBe(false)

    api.postJson.mockResolvedValueOnce({ status: 'error' })
    expect(await reset.run()).toBe(false)
  })
})
