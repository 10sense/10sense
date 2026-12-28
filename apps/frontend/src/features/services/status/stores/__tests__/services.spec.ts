import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
vi.mock('@/lib/api', () => api)

import { useServicesStatusStore } from '../services'

const row = (id: string, running: number, locked = 0) => ({
  id,
  name: id.split('/')[0],
  description: id,
  running,
  locked,
})

describe('Services status store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('reads the services and their state', async () => {
    api.postSearch.mockResolvedValue({ rows: [row('configd', 1, 1), row('kea-dhcp/v4', 0)] })
    const { list } = useServicesStatusStore()
    await list.load()
    expect(list.rows).toEqual([
      { id: 'configd', name: 'configd', description: 'configd', running: true, locked: true },
      {
        id: 'kea-dhcp/v4',
        name: 'kea-dhcp',
        description: 'kea-dhcp/v4',
        running: false,
        locked: false,
      },
    ])
  })

  it('posts a command for an instance by name and id', async () => {
    api.postJson.mockResolvedValue({ result: 'ok' })
    api.postSearch.mockResolvedValue({ rows: [row('kea-dhcp/v4', 1)] })
    const { command } = useServicesStatusStore()
    expect(await command.run('kea-dhcp/v4', 'start', 'KEA DHCPv4 server')).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith(
      '/core/service/start/{name}/{id}',
      {},
      { name: 'kea-dhcp', id: 'v4' }
    )
  })

  it('gives a row the state and the command that runs', async () => {
    api.postSearch.mockResolvedValue({ rows: [row('cron', 0)] })
    let resolve: (value: unknown) => void = () => undefined
    api.postJson.mockReturnValue(new Promise((r) => (resolve = r)))
    const store = useServicesStatusStore()
    await store.list.load()
    const cron = store.list.rows[0]!
    expect(store.controlOf(cron)).toMatchObject({ status: 'stopped', busy: null })
    const started = store.controlOf(cron).run('start')
    expect(store.controlOf(cron).busy).toBe('start')
    api.postSearch.mockResolvedValue({ rows: [row('cron', 1)] })
    resolve({ result: 'ok' })
    await started
    expect(store.controlOf(store.list.rows[0]!)).toMatchObject({ status: 'running', busy: null })
  })

  it('fails a stop that leaves the service running', async () => {
    api.postJson.mockResolvedValue({ result: 'ok' })
    api.postSearch.mockResolvedValue({ rows: [row('cron', 1)] })
    const { command } = useServicesStatusStore()
    expect(await command.run('cron', 'stop', 'Cron')).toBe(false)
    expect(api.postJson).toHaveBeenCalledWith('/core/service/stop/{name}', {}, { name: 'cron' })
    expect(command.error?.map((m) => ('key' in m ? m.key : ''))).toEqual([
      'services.status.errors.stop',
      'app.service_control.errors.still_running',
    ])
  })

  it.each([
    ['start', 0],
    ['stop', 1],
    ['restart', 0],
  ] as const)(
    'reports no outcome of a %s when the list after it did not load',
    async (name, running) => {
      api.postSearch.mockResolvedValueOnce({ rows: [row('cron', running)] })
      const { list, command } = useServicesStatusStore()
      await list.load()
      api.postJson.mockResolvedValue({ result: 'ok' })
      api.postSearch.mockRejectedValue(new Error('down'))
      await command.run('cron', name, 'Cron')
      expect(api.postJson).toHaveBeenCalledOnce()
      expect(command.error).toBeNull()
      expect(list.error).not.toBeNull()
    }
  )

  describe('a command that failed', () => {
    const answer = (cron: number, ntpd = 1) =>
      api.postSearch.mockResolvedValue({ rows: [row('cron', cron), row('ntpd', ntpd)] })

    /** Two running services, of which cron does not restart. */
    async function failedRestart() {
      answer(1)
      const store = useServicesStatusStore()
      await store.list.load()
      const control = (id: string) =>
        store.controlOf(store.list.rows.find((service) => service.id === id)!)
      api.postJson.mockRejectedValueOnce(new Error('down'))
      await control('cron').run('restart')
      return { store, control }
    }

    it('is the error of its service only', async () => {
      const { store, control } = await failedRestart()
      expect(control('cron').error).toEqual({ command: 'restart', message: store.command.error })
      expect(control('cron').reporter).toBe(store.command)
      expect(control('ntpd').error).toBeNull()
      expect(control('ntpd').reporter).toBeUndefined()
    })

    it('is forgotten as the next command starts, for any service', async () => {
      const { control } = await failedRestart()
      let resolve: (value: unknown) => void = () => undefined
      api.postJson.mockReturnValueOnce(new Promise((r) => (resolve = r)))
      const restarted = control('ntpd').run('restart')
      expect(control('cron').error).toBeNull()

      // One command at a time: this one does nothing.
      await control('cron').run('stop')
      expect(api.postJson).toHaveBeenCalledTimes(2)
      expect(control('ntpd').busy).toBe('restart')

      answer(1, 0)
      resolve({ result: 'ok' })
      await restarted
      expect(control('ntpd').error?.command).toBe('restart')
      expect(control('cron').error).toBeNull()
    })

    it('is dropped by its own service, not by another', async () => {
      const { control } = await failedRestart()
      control('ntpd').dismiss?.()
      expect(control('cron').error).not.toBeNull()
      control('cron').dismiss?.()
      expect(control('cron').error).toBeNull()
    })

    it('stays while the state is the same, and goes when it changes', async () => {
      const { store, control } = await failedRestart()
      await store.list.load()
      expect(control('cron').error).not.toBeNull()
      answer(0)
      await store.list.load()
      expect(control('cron').error).toBeNull()

      // The state of before does not bring it back.
      answer(1)
      await store.list.load()
      expect(control('cron').error).toBeNull()
    })
  })
})
