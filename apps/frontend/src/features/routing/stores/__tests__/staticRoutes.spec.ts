import { beforeEach, describe, expect, it, vi } from 'vitest'
import { rendered, rendersAs } from '@/tests/messages'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { useStaticRoutesStore } from '../staticRoutes'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

/** The routing stores these tests use. */
const useRoutingStore = () => ({ routes: useStaticRoutesStore() })

const emit = vi.spyOn(bus, 'emit')

beforeEach(() => {
  emit.mockClear()
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset()
  vi.mocked(postJson).mockReset()
})

describe('routing store: static routes', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(getJson).mockReset()
    vi.mocked(postJson).mockReset()
  })

  const routeSearch = {
    rows: [
      {
        uuid: 'r1',
        network: '10.0.0.0/8',
        gateway: 'WAN_GW',
        '%gateway': 'WAN_GW - 10.0.0.1',
        descr: 'lab',
        enabled: '1',
      },
      { uuid: 'r2', network: '10.0.0.0/8', gateway: 'LAN_GW', descr: null, enabled: '0' },
    ],
  }

  it('loads routes and flags shared networks when ECMP is off', async () => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/routes/routes/ecmp_enabled' ? { status: 'off' } : routeSearch
    )
    const store = useRoutingStore()
    await store.routes.list.load()

    expect(store.routes.list.rows).toEqual([
      {
        id: 'r1',
        network: '10.0.0.0/8',
        gateway: 'WAN_GW',
        gatewayLabel: 'WAN_GW - 10.0.0.1',
        description: 'lab',
        disabled: false,
      },
      {
        id: 'r2',
        network: '10.0.0.0/8',
        gateway: 'LAN_GW',
        gatewayLabel: 'LAN_GW',
        description: '',
        disabled: true,
      },
    ])
    expect(store.routes.ecmpEnabled).toBe(false)
    expect(store.routes.sharedNetworks).toEqual(['10.0.0.0/8'])
  })

  it('skips the ECMP request when no network is shared', async () => {
    vi.mocked(getJson).mockResolvedValue({ rows: [routeSearch.rows[0]] })
    const store = useRoutingStore()
    await store.routes.list.load()

    expect(getJson).not.toHaveBeenCalledWith('/routes/routes/ecmp_enabled')
    expect(store.routes.ecmpEnabled).toBeNull()
  })

  it('opens a route with its gateway choices and maps save validations', async () => {
    vi.mocked(getJson).mockResolvedValue({
      route: {
        network: '10.0.0.0/8',
        gateway: {
          WAN_GW: { value: 'WAN_GW - 10.11.70.1', selected: 1 },
          LAN_GW: { value: 'LAN_GW - 10.11.11.254', selected: 0 },
        },
        descr: 'lab',
        enabled: '1',
      },
    })
    const store = useRoutingStore()
    await store.routes.editor.open('r1')

    expect(getJson).toHaveBeenCalledWith('/routes/routes/getroute/{uuid}', { uuid: 'r1' })
    expect(store.routes.editor.detail?.form).toEqual({
      enabled: true,
      network: '10.0.0.0/8',
      gateway: 'WAN_GW',
      descr: 'lab',
    })
    expect(store.routes.editor.detail?.options.gateway).toHaveLength(2)

    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: {
        'route.network': 'Specify a valid network matching the gateways ip protocol.',
      },
    })
    const ok = await store.routes.editor.save({
      ...store.routes.editor.detail!.form,
      network: 'nope',
    })
    expect(ok).toBe(false)
    expect(store.routes.editor.validations).toEqual({
      network: 'Specify a valid network matching the gateways ip protocol.',
    })
    expect(store.routes.apply.pending).toBe(false)
    expect(emit).not.toHaveBeenCalled()
  })

  it('has the firewall check a route without saving it', async () => {
    vi.mocked(getJson).mockResolvedValue({
      route: {
        network: '',
        gateway: { WAN_GW: { value: 'WAN_GW', selected: 1 } },
        descr: '',
        enabled: '1',
      },
    })
    const store = useRoutingStore()
    await store.routes.editor.open('r1')
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'route.network': 'A value is required.' },
    })

    const form = store.routes.editor.detail!.form
    expect(await store.routes.editor.verify!(form)).toEqual({ network: 'A value is required.' })
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { route: { enabled: '1', network: '', gateway: 'WAN_GW', descr: '' } },
      { module: 'routes', controller: 'routes', path: 'route', uuid: 'r1' }
    )
    expect(store.routes.apply.pending).toBe(false)
  })

  it('names the saved route by description, else network', async () => {
    vi.mocked(getJson).mockResolvedValue({
      route: { network: '', gateway: {}, descr: '', enabled: '1' },
    })
    vi.mocked(postJson).mockResolvedValue({ result: 'saved' })
    const store = useRoutingStore()

    await store.routes.editor.open()
    await store.routes.editor.save({
      ...store.routes.editor.detail!.form,
      network: '10.1.0.0/16',
    })
    expect(emit).toHaveBeenLastCalledWith('notify', {
      severity: 'success',
      message: rendersAs('Route "10.1.0.0/16" created. Apply changes to activate.'),
    })

    await store.routes.editor.open('r1')
    await store.routes.editor.save({ ...store.routes.editor.detail!.form, descr: 'lab' })
    expect(emit).toHaveBeenLastCalledWith('notify', {
      severity: 'success',
      message: rendersAs('Route "lab" saved. Apply changes to activate.'),
    })
  })

  it('names a removed route, although the reload no longer has it', async () => {
    const store = useRoutingStore()
    await reload(store)
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    vi.mocked(getJson).mockResolvedValue({ rows: [] })

    expect(await store.routes.removeMany.run(['r1'])).toBe(true)

    expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
      severity: 'success',
      message: rendersAs('Route 10.0.0.0/8 removed.'),
    })
  })

  it('removes routes one request each and reports partial failures', async () => {
    vi.mocked(getJson).mockResolvedValue(routeSearch)
    vi.mocked(postJson)
      .mockResolvedValueOnce({ result: 'deleted' })
      .mockResolvedValueOnce({ result: 'not found' })
    const store = useRoutingStore()
    // The list shows the failure (`ActionError`).
    store.routes.removeMany.attach()

    expect(await store.routes.removeMany.run(['r1', 'r2'])).toBe(false)

    expect(postJson).toHaveBeenCalledWith('/routes/routes/delroute/{uuid}', {}, { uuid: 'r1' })
    expect(postJson).toHaveBeenCalledWith('/routes/routes/delroute/{uuid}', {}, { uuid: 'r2' })
    expect(rendered(store.routes.removeMany.error)).toBe('Could not remove the routes.')
    expect(store.routes.apply.pending).toBe(true)
    expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
      severity: 'warning',
      message: rendersAs('1 of 2 routes removed; 1 failed.'),
    })
  })

  const reload = async (store: ReturnType<typeof useRoutingStore>) => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/routes/routes/ecmp_enabled' ? { status: 'on' } : routeSearch
    )
    await store.routes.list.load()
  }

  it('filters by family and prunes the selection to visible routes', async () => {
    const store = useRoutingStore()
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/routes/routes/ecmp_enabled'
        ? { status: 'on' }
        : {
            rows: [
              ...routeSearch.rows,
              { uuid: 'r3', network: 'fd00::/8', gateway: 'WAN_GW', descr: '', enabled: '1' },
            ],
          }
    )
    await store.routes.list.load()
    expect(store.routes.familyCounts).toEqual({ all: 3, inet: 2, inet6: 1 })

    store.routes.selection.start()
    store.routes.selection.setAll(true)
    expect(store.routes.selection.ids).toEqual(['r1', 'r2', 'r3'])
    store.routes.family = 'inet'
    expect(store.routes.filtered.map((r) => r.id)).toEqual(['r1', 'r2'])
    expect(store.routes.selection.ids).toEqual(['r1', 'r2'])
    expect(store.routes.filtersActive).toBe(true)
  })

  it('toggles routes one request each and marks the change pending', async () => {
    const store = useRoutingStore()
    await reload(store)
    vi.mocked(postJson).mockResolvedValue({ result: 'Disabled' })

    expect(await store.routes.toggle.run(['r1'], false)).toBe(true)

    expect(postJson).toHaveBeenCalledWith(
      '/routes/routes/toggleroute/{uuid}/{enabled}',
      {},
      { uuid: 'r1', enabled: '0' }
    )
    expect(store.routes.apply.pending).toBe(true)
    expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
      severity: 'success',
      message: rendersAs('Route 10.0.0.0/8 disabled. Apply changes to activate.'),
    })
  })

  it('applies with the routes reconfigure and keeps pending when it fails', async () => {
    const store = useRoutingStore()
    store.routes.apply.mark()
    vi.mocked(postJson).mockResolvedValueOnce({ status: 'failed' })
    await store.routes.apply.apply()
    expect(postJson).toHaveBeenCalledWith('/routes/routes/reconfigure')
    expect(store.routes.apply.pending).toBe(true)
    expect(store.routes.apply.error).not.toBeNull()
    expect(emit).toHaveBeenLastCalledWith('notify', {
      severity: 'danger',
      message: store.routes.apply.error,
      id: 'apply:routes',
    })

    vi.mocked(postJson).mockResolvedValueOnce({ status: 'ok' })
    await store.routes.apply.apply()
    expect(store.routes.apply.pending).toBe(false)
    expect(store.routes.apply.error).toBeNull()
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'success',
      message: rendersAs('Route changes applied.'),
      id: 'apply:routes',
    })
    expect(emit).toHaveBeenLastCalledWith('system:changed')
  })

  it('keeps a route that could not be removed selected', async () => {
    const store = useRoutingStore()
    await reload(store)
    store.routes.selection.start()
    store.routes.selection.setAll(true)
    vi.mocked(postJson)
      .mockResolvedValueOnce({ result: 'deleted' })
      .mockResolvedValueOnce({ result: 'not found' })
    // The firewall still has r2 afterwards.
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/routes/routes/ecmp_enabled' ? { status: 'on' } : { rows: [routeSearch.rows[1]] }
    )

    await store.routes.removeMany.run(store.routes.selection.ids)

    expect(store.routes.selection.ids).toEqual(['r2'])
  })

  it("removes the drawer's route by name and marks the change pending", async () => {
    const store = useRoutingStore()
    await reload(store)
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })

    expect(await store.routes.removal.run('r1', 'lab')).toBe(true)

    expect(postJson).toHaveBeenCalledWith('/routes/routes/delroute/{uuid}', {}, { uuid: 'r1' })
    expect(store.routes.apply.pending).toBe(true)
    expect(emit).toHaveBeenLastCalledWith('notify', {
      severity: 'success',
      message: rendersAs('Route lab removed.'),
    })
  })

  it('says when the firewall did not remove the route', async () => {
    const store = useRoutingStore()
    await reload(store)
    store.routes.removal.attach()
    vi.mocked(postJson).mockResolvedValue({ result: 'not found' })

    expect(await store.routes.removal.run('r1', 'lab')).toBe(false)

    expect(rendered(store.routes.removal.error)).toBe('Could not remove the route.')
    expect(store.routes.apply.pending).toBe(false)
  })
})
