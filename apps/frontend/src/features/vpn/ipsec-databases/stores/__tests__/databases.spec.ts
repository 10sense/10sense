import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('@/lib/api', () => api)

import { useSadStore } from '../sad'
import { useSpdStore } from '../spd'

/** A SAD record as list_sad.py writes it: digits become numbers, blanks null. */
const sa = {
  id: 'a1',
  src: '203.0.113.2',
  dst: '198.51.100.1',
  satype: 'esp',
  spi: 'c1a2b3d4',
  mode: 'tunnel',
  reqid: 2,
  state: 'mature',
  replay: 16,
  alg_enc: 'aes-gcm-16',
  alg_auth: null,
  addtime_created: 'Dec 19 10:15:00 2026',
  bytes_current: 1536,
  ikeid: 'c1',
  phase1desc: 'office',
  phase2desc: 'lan',
}

describe('IPsec database stores', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('reads the security associations, every value as text', async () => {
    api.getJson.mockResolvedValueOnce({ rows: [sa, { id: 'a2', spi: '0001' }] })
    const { list } = useSadStore()
    await list.load()
    expect(api.getJson).toHaveBeenCalledWith('/ipsec/sad/search')
    expect(list.rows[0]).toEqual({
      id: 'a1',
      source: '203.0.113.2',
      destination: '198.51.100.1',
      protocol: 'esp',
      spi: 'c1a2b3d4',
      mode: 'tunnel',
      state: 'mature',
      replay: '16',
      encryption: 'aes-gcm-16',
      authentication: '',
      created: 'Dec 19 10:15:00 2026',
      lastUsed: '',
      bytes: 1536,
      tunnel: { reqid: '2', ikeid: 'c1', phase1: 'office', phase2: 'lan' },
    })
    expect(list.rows[1]).toMatchObject({
      spi: '0001',
      bytes: null,
      tunnel: { reqid: '', ikeid: '', phase1: '', phase2: '' },
    })
  })

  it('reads the security policies with their ports and tunnel endpoints', async () => {
    api.getJson.mockResolvedValueOnce({
      rows: [
        {
          id: 'p1',
          src: '10.11.11.0/24',
          src_port: 'any',
          dst: '10.20.0.0/24',
          dst_port: '500',
          upperspec: 'any',
          dir: 'out',
          type: 'ipsec',
          proto: 'esp',
          mode: 'tunnel',
          'src-dst': ['203.0.113.2', '198.51.100.1'],
          level: 'unique',
          reqid: '2',
          ikeid: null,
          phase1desc: null,
          phase2desc: null,
        },
      ],
    })
    const { list } = useSpdStore()
    await list.load()
    expect(list.rows).toEqual([
      {
        id: 'p1',
        direction: 'out',
        source: '10.11.11.0/24',
        destination: '10.20.0.0/24[500]',
        upperspec: 'any',
        type: 'ipsec',
        protocol: 'esp',
        mode: 'tunnel',
        level: 'unique',
        endpoints: ['203.0.113.2', '198.51.100.1'],
        tunnel: { reqid: '2', ikeid: '', phase1: '', phase2: '' },
      },
    ])
  })

  it('drops an entry by its id, then lists again', async () => {
    api.getJson.mockResolvedValueOnce({ rows: [sa] }).mockResolvedValueOnce({ rows: [] })
    const store = useSadStore()
    await store.list.load()
    api.postJson.mockResolvedValueOnce({ status: 'found', items: [], result: 'ok' })
    expect(await store.drop.run(store.list.rows[0]!)).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith('/ipsec/sad/delete/{id}', {}, { id: 'a1' })
    expect(store.list.rows).toEqual([])
  })

  it('reports a drop the firewall refused, and still lists again', async () => {
    api.getJson.mockResolvedValue({ rows: [] })
    const store = useSpdStore()
    api.postJson.mockResolvedValueOnce({ result: 'failed' })
    const entry = { id: 'p1' } as Parameters<typeof store.drop.run>[0]
    // As ActionError does: the error is kept while it is on screen.
    store.drop.attach()
    expect(await store.drop.run(entry)).toBe(false)
    expect(api.postJson).toHaveBeenCalledWith('/ipsec/spd/delete/{id}', {}, { id: 'p1' })
    expect(store.drop.error).toEqual([{ key: 'vpn.ipsec_databases.spd.errors.drop' }])
    expect(api.getJson).toHaveBeenCalledWith('/ipsec/spd/search')
  })

  it('is not loaded when the list failed: its entries are not known to be gone', async () => {
    api.getJson.mockRejectedValueOnce(new Error('denied'))
    const store = useSadStore()
    await store.list.load()
    expect(store.list.error).not.toBeNull()
    expect(store.isLoaded).toBe(false)
  })

  it('does not report as dropped an entry that no longer matched', async () => {
    api.getJson.mockResolvedValue({ rows: [] })
    const store = useSadStore()
    // Upstream answers `ok` even when the id matched nothing.
    api.postJson.mockResolvedValueOnce({ status: 'not_found', items: [], result: 'ok' })
    const entry = { id: 'a1' } as Parameters<typeof store.drop.run>[0]
    store.drop.attach()
    expect(await store.drop.run(entry)).toBe(false)
    expect(store.drop.error).toEqual([
      { key: 'vpn.ipsec_databases.sad.errors.drop' },
      { key: 'vpn.ipsec_databases.gone' },
    ])
  })
})
