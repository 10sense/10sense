import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders } from 'axios'
import { getJson, postJson } from '@/lib/api'
import { useNtpdServersStore, wireForm } from '../servers'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(async () => ({ rows: [] })),
}))

const row = { host: 'time.example.com', prefer: '1', pool: '0', iburst: '1', noselect: '0' }

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset()
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
})

describe('time servers', () => {
  it('lists the servers the plugin gives', async () => {
    vi.mocked(getJson).mockResolvedValue({ rows: [row] })
    const store = useNtpdServersStore()
    await store.list.load()
    expect(getJson).toHaveBeenCalledWith('/tensense/ntp_servers/search')
    expect(store.list.rows).toEqual([row])
    expect(store.missing).toBe(false)
  })

  it('is missing without the plugin', async () => {
    vi.mocked(getJson).mockRejectedValue(
      new AxiosError('404', undefined, undefined, undefined, {
        status: 404,
        statusText: '',
        headers: {},
        data: {},
        config: { headers: new AxiosHeaders() },
      })
    )
    const store = useNtpdServersStore()
    await store.list.load()
    expect(store.missing).toBe(true)
  })

  it('starts a new server without options, and reads one by its host', async () => {
    const { editor } = useNtpdServersStore()
    await editor.open()
    expect(getJson).not.toHaveBeenCalled()
    expect(editor.detail?.form).toEqual({
      host: '',
      prefer: false,
      pool: false,
      iburst: false,
      noselect: false,
    })

    vi.mocked(getJson).mockResolvedValue({ server: row })
    await editor.open('time.example.com')
    expect(getJson).toHaveBeenCalledWith('/tensense/ntp_servers/get/{host}', {
      host: 'time.example.com',
    })
    expect(editor.detail?.form).toEqual({
      host: 'time.example.com',
      prefer: true,
      pool: false,
      iburst: true,
      noselect: false,
    })
  })

  it('adds a server, and sets one by its host', async () => {
    vi.mocked(getJson).mockResolvedValue({ rows: [] })
    const { editor } = useNtpdServersStore()
    await editor.open()
    expect(
      await editor.save({ ...editor.detail!.form, host: ' ntp.example.com ', iburst: true })
    ).toBe(true)
    expect(postJson).toHaveBeenLastCalledWith('/tensense/ntp_servers/add', {
      server: { host: 'ntp.example.com', prefer: '0', pool: '0', iburst: '1', noselect: '0' },
    })

    vi.mocked(getJson).mockResolvedValue({ server: row })
    await editor.open('time.example.com')
    await editor.save({ ...editor.detail!.form, host: 'other.example.com' })
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/ntp_servers/set/{host}',
      { server: expect.objectContaining({ host: 'other.example.com', prefer: '1' }) },
      { host: 'time.example.com' }
    )
  })

  it('removes a server by its host', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    vi.mocked(getJson).mockResolvedValue({ rows: [] })
    const { removal } = useNtpdServersStore()
    expect(await removal.run('time.example.com')).toBe(true)
    expect(postJson).toHaveBeenCalledWith(
      '/tensense/ntp_servers/del/{host}',
      {},
      { host: 'time.example.com' }
    )
  })
})

describe('wireForm', () => {
  it('sends a pool.ntp.org host as a pool, as upstream', () => {
    expect(wireForm({ host: '2.opnsense.pool.ntp.org', pool: false })).toMatchObject({ pool: '1' })
    expect(wireForm({ host: 'pool.example.com', pool: false })).toMatchObject({ pool: '0' })
  })
})
