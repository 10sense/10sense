import { beforeEach, describe, expect, it, vi } from 'vitest'
import { rendered, rendersAs } from '@/tests/messages'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders } from 'axios'
import { getJson, postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { isSelectable, useGatewaysStore } from '../gateways'
import { useGatewayGroupsStore } from '../gatewayGroups'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), RECONFIGURE_TIMEOUT: 120_000 }))

/** The routing stores these tests use. */
const useRoutingStore = () => {
  const gateways = useGatewaysStore()
  return { gateways, gatewayApply: gateways.apply }
}

const UUID = '6b0f4b5e-5a0e-4a8e-9a43-0f1f3d6c2a11'

// Shapes as SettingsController returns them (see gateway.dto.ts).
const searchResponse = {
  rows: [
    {
      uuid: UUID,
      name: 'WAN_GW',
      interface_descr: 'WAN',
      gateway: '10.11.70.1',
      defaultgw: true,
      upstream: true,
      disabled: false,
      virtual: false,
      descr: 'Upstream',
      monitor: '10.11.70.1',
      ipprotocol: 'inet',
      priority: '255',
      status: 'Online',
      label_class: 'fa fa-plug text-success',
      delay: '1.2 ms',
      stddev: '0.1 ms',
      loss: '0.0 %',
    },
    {
      uuid: 'WAN_DHCP6',
      name: 'WAN_DHCP6',
      interface_descr: 'WAN',
      defaultgw: false,
      virtual: true,
      ipprotocol: 'inet6',
      status: 'Pending',
      label_class: 'fa fa-plug text-default',
      delay: '~',
      stddev: '~',
      loss: '~',
    },
  ],
}

const getResponse = {
  gateway_item: {
    disabled: '0',
    name: 'WAN_GW',
    descr: 'Upstream',
    interface: {
      wan: { value: 'WAN', selected: 1 },
      lan: { value: 'LAN', selected: 0 },
    },
    ipprotocol: {
      inet: { value: 'IPv4', selected: 1 },
      inet6: { value: 'IPv6', selected: 0 },
    },
    gateway: '10.11.70.1',
    defaultgw: '1',
    fargw: '0',
    monitor_disable: '0',
    monitor: '10.11.70.1',
    priority: '255',
    weight: '3',
    latencylow: '',
  },
}

beforeEach(() => {
  // The pending flag is persisted in localStorage.
  localStorage.clear()
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset()
  vi.mocked(postJson).mockReset()
  vi.restoreAllMocks()
  vi.spyOn(bus, 'emit')
})

describe('routing store: gateways', () => {
  it('normalizes the search rows', async () => {
    vi.mocked(getJson).mockResolvedValue(searchResponse)
    const store = useRoutingStore()
    await store.gateways.list.load()

    expect(getJson).toHaveBeenCalledWith('/routing/settings/search_gateway')
    expect(store.gateways.list.rows).toHaveLength(2)
    expect(store.gateways.list.rows[0]).toMatchObject({
      id: UUID,
      protocol: 'IPv4',
      active: true,
      upstream: true,
      severity: 'success',
      description: 'Upstream',
    })
    expect(store.gateways.list.rows[1]).toMatchObject({
      id: 'WAN_DHCP6',
      address: null,
      protocol: 'IPv6',
      virtual: true,
      severity: 'secondary',
    })
  })

  it('reports a failed load and keeps going', async () => {
    vi.mocked(getJson).mockRejectedValue(new Error('network'))
    const store = useRoutingStore()
    await store.gateways.list.load()
    expect(rendered(store.gateways.list.error)).toMatch(/Could not load the gateways/)
  })

  it('names a missing privilege', async () => {
    const response = {
      status: 403,
      statusText: 'Forbidden',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: {},
    }
    vi.mocked(getJson).mockRejectedValue(
      new AxiosError('Forbidden', '403', undefined, undefined, response)
    )
    const store = useRoutingStore()
    await store.gateways.list.load()
    expect(rendered(store.gateways.list.error)).toMatch(/lacks the privilege/)
  })

  it('opens a gateway: booleans and option lists become typed form values', async () => {
    vi.mocked(getJson).mockResolvedValue(getResponse)
    const store = useRoutingStore()
    await store.gateways.editor.open(UUID)

    expect(getJson).toHaveBeenCalledWith('/routing/settings/get_gateway/{uuid}', { uuid: UUID })
    expect(Object.keys(store.gateways.editor.detail!.form)).toHaveLength(25) // every dialog field
    expect(store.gateways.editor.detail?.form).toMatchObject({
      weight: '3',
      latencylow: '',
      force_down: false,
      nosync: false,
      disabled: false,
      name: 'WAN_GW',
      descr: 'Upstream',
      interface: 'wan',
      ipprotocol: 'inet',
      priority: '255',
      gateway: '10.11.70.1',
      defaultgw: true,
      fargw: false,
      monitor_disable: false,
      monitor: '10.11.70.1',
    })
    expect(store.gateways.editor.detail?.options.interface).toEqual([
      { value: 'wan', label: 'WAN' },
      { value: 'lan', label: 'LAN' },
    ])
  })

  it('saves every model value back, with edited fields in wire form', async () => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/routing/settings/search_gateway' ? searchResponse : getResponse
    )
    vi.mocked(postJson).mockResolvedValue({ result: 'saved' })
    const store = useRoutingStore()
    await store.gateways.editor.open(UUID)

    const ok = await store.gateways.editor.save({
      ...store.gateways.editor.detail!.form,
      disabled: true,
      interface: 'lan',
    })

    expect(ok).toBe(true)
    expect(store.gatewayApply.changes).toContainEqual({
      severity: 'success',
      message: rendersAs('Gateway "WAN_GW" saved. Apply to activate.'),
    })
    expect(postJson).toHaveBeenCalledWith(
      '/routing/settings/set_gateway/{uuid}',
      {
        gateway_item: expect.objectContaining({
          disabled: '1',
          interface: 'lan',
          ipprotocol: 'inet',
          defaultgw: '1',
          fargw: '0',
          // Not in the drawer: sent back unchanged.
          weight: '3',
          latencylow: '',
        }),
      },
      { uuid: UUID }
    )
    expect(store.gatewayApply.pending).toBe(true)
  })

  it('creates a gateway: model defaults from get_gateway, saved with add_gateway', async () => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/routing/settings/search_gateway' ? searchResponse : getResponse
    )
    vi.mocked(postJson).mockResolvedValue({ result: 'saved', uuid: UUID })
    const store = useRoutingStore()
    await store.gateways.editor.open()

    expect(getJson).toHaveBeenCalledWith('/routing/settings/get_gateway')
    expect(store.gateways.editor.detail?.id).toBeNull()

    const ok = await store.gateways.editor.save({
      ...store.gateways.editor.detail!.form,
      name: 'NEW_GW',
    })

    expect(ok).toBe(true)
    expect(store.gatewayApply.changes).toContainEqual({
      severity: 'success',
      message: rendersAs('Gateway "NEW_GW" created. Apply to activate.'),
    })
    expect(postJson).toHaveBeenCalledWith('/routing/settings/add_gateway', {
      gateway_item: expect.objectContaining({ name: 'NEW_GW', interface: 'wan' }),
    })
    expect(store.gatewayApply.pending).toBe(true)
  })

  it('maps server validations to fields and stays unsaved', async () => {
    vi.mocked(getJson).mockResolvedValue(getResponse)
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'gateway_item.priority': 'Priority must be a value between 1 and 255.' },
    })
    const store = useRoutingStore()
    await store.gateways.editor.open(UUID)

    const ok = await store.gateways.editor.save({
      ...store.gateways.editor.detail!.form,
      priority: '999',
    })

    expect(ok).toBe(false)
    expect(store.gateways.editor.validations).toEqual({
      priority: 'Priority must be a value between 1 and 255.',
    })
    expect(store.gatewayApply.pending).toBe(false)
  })

  it('applies pending changes with reconfigure', async () => {
    vi.mocked(getJson).mockResolvedValue(searchResponse)
    vi.mocked(postJson).mockResolvedValue({ status: 'ok' })
    const store = useRoutingStore()
    store.gatewayApply.mark()

    await store.gatewayApply.apply()

    expect(postJson).toHaveBeenCalledWith('/routing/settings/reconfigure', {}, undefined, {
      timeout: 120_000,
    })
    expect(store.gatewayApply.pending).toBe(false)
    expect(store.gatewayApply.error).toBeNull()
  })

  it('keeps changes pending when reconfigure fails', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'failed' })
    const store = useRoutingStore()
    store.gatewayApply.mark()

    await store.gatewayApply.apply()

    expect(store.gatewayApply.pending).toBe(true)
    expect(rendered(store.gatewayApply.error)).toMatch(/did not apply|Could not apply/)
  })

  describe('after an apply', () => {
    const SEARCH = '/routing/settings/search_gateway'
    const GROUPS = '/routing/group_settings/search'
    /** The lists asked for since the last call. */
    const requested = () => {
      const paths = vi.mocked(getJson).mock.calls.map(([path]) => path)
      vi.mocked(getJson).mockClear()
      return paths.sort()
    }

    beforeEach(() => {
      vi.mocked(getJson).mockImplementation(async (path) =>
        path === SEARCH ? searchResponse : { rows: [] }
      )
      vi.mocked(postJson).mockResolvedValue({ status: 'ok' })
    })

    it('reloads the gateways, and leaves groups that were never loaded alone', async () => {
      const gateways = useGatewaysStore()
      useGatewayGroupsStore()
      await gateways.list.load()
      requested()

      await gateways.apply.apply()
      expect(requested()).toEqual([SEARCH])
    })

    it('reloads the groups too once they were loaded, also when there are none', async () => {
      const gateways = useGatewaysStore()
      const groups = useGatewayGroupsStore()
      await Promise.all([gateways.list.load(), groups.list.load()])
      requested()

      await gateways.apply.apply()
      expect(requested()).toEqual([GROUPS, SEARCH])
    })

    it('loads no gateways that were never asked for', async () => {
      const groups = useGatewayGroupsStore()
      useGatewaysStore()
      await groups.list.load()
      requested()

      await groups.apply.apply()
      expect(requested()).toEqual([GROUPS])
    })
  })

  it('has one apply with the gateway groups, from either side', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'ok' })
    const gateways = useGatewaysStore()
    const groups = useGatewayGroupsStore()

    gateways.apply.mark()
    expect(groups.apply.pending).toBe(true)
    await groups.apply.apply()
    expect(gateways.apply.pending).toBe(false)

    groups.apply.mark()
    expect(gateways.apply.pending).toBe(true)
    await gateways.apply.apply()
    expect(groups.apply.pending).toBe(false)
  })

  it('ignores a slow drawer load that was superseded', async () => {
    let release!: (value: unknown) => void
    const slow = new Promise((resolve) => (release = resolve))
    vi.mocked(getJson).mockImplementation(async (_path, params) =>
      (params as { uuid?: string } | undefined)?.uuid === 'A'
        ? slow
        : { gateway_item: { ...getResponse.gateway_item, name: 'B_GW' } }
    )
    const store = useRoutingStore()
    const first = store.gateways.editor.open('A')
    await store.gateways.editor.open('B')
    release({ gateway_item: { ...getResponse.gateway_item, name: 'A_GW' } })
    await first
    expect(store.gateways.editor.detail?.id).toBe('B')
    expect(store.gateways.editor.detail?.form.name).toBe('B_GW')
  })

  describe('remove and enable/disable', () => {
    const OTHER = '7c1f5c6a-6b1f-4b9f-8b54-1a2a4e7d3b22'
    const errorResponse = (message: string) =>
      new AxiosError('Server Error', '500', undefined, undefined, {
        status: 500,
        statusText: 'Internal Server Error',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { errorMessage: message },
      })

    it('removes a gateway, marks apply and reloads', async () => {
      vi.mocked(getJson).mockResolvedValue(searchResponse)
      vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
      const store = useRoutingStore()
      await store.gateways.list.load()

      expect(await store.gateways.removeMany.run([UUID])).toBe(true)

      expect(store.gatewayApply.changes).toContainEqual({
        severity: 'success',
        message: rendersAs('Gateway WAN_GW removed.'),
      })
      expect(postJson).toHaveBeenCalledWith(
        '/routing/settings/del_gateway/{uuid}',
        {},
        { uuid: UUID }
      )
      expect(store.gatewayApply.pending).toBe(true)
      expect(getJson).toHaveBeenCalledWith('/routing/settings/search_gateway')
    })

    it('surfaces the "in use" message and does not mark apply', async () => {
      vi.mocked(getJson).mockResolvedValue(searchResponse)
      vi.mocked(postJson).mockRejectedValue(
        errorResponse("Gateway WAN_GW cannot be deleted because it is in use on Interface 'WAN'")
      )
      const store = useRoutingStore()

      expect(await store.gateways.removeMany.run([UUID])).toBe(false)

      expect(rendered(store.gateways.removeMany.error)).toMatch(/in use on Interface/)
      expect(bus.emit).not.toHaveBeenCalledWith('notify', expect.anything())
      expect(store.gatewayApply.pending).toBe(false)
    })

    it('treats result "failed" as a failure', async () => {
      vi.mocked(getJson).mockResolvedValue(searchResponse)
      vi.mocked(postJson).mockResolvedValue({ result: 'failed' })
      const store = useRoutingStore()

      expect(await store.gateways.removeMany.run([UUID])).toBe(false)
      expect(rendered(store.gateways.removeMany.error)).toBe('Could not remove the gateway.')
    })

    it('keeps a gateway that could not be removed selected', async () => {
      vi.mocked(getJson).mockResolvedValueOnce({
        rows: [searchResponse.rows[0], { ...searchResponse.rows[0], uuid: OTHER, name: 'B' }],
      })
      // The firewall still has B afterwards.
      vi.mocked(getJson).mockResolvedValue({
        rows: [{ ...searchResponse.rows[0], uuid: OTHER, name: 'B' }],
      })
      vi.mocked(postJson).mockImplementation(async (_path, _body, params) =>
        (params as { uuid: string }).uuid === UUID ? { result: 'deleted' } : { result: 'failed' }
      )
      const store = useRoutingStore()
      await store.gateways.list.load()

      await store.gateways.removeMany.run([UUID, OTHER])

      expect(store.gateways.list.rows.map((g) => g.id)).toEqual([OTHER])
      expect(bus.emit).toHaveBeenCalledWith('notify', {
        severity: 'warning',
        message: rendersAs('1 of 2 gateways removed; 1 failed.'),
      })
    })

    it('rules virtual gateways out of bulk actions', async () => {
      vi.mocked(getJson).mockResolvedValue(searchResponse)
      const store = useRoutingStore()
      await store.gateways.list.load()

      expect(store.gateways.list.rows.filter(isSelectable).map((g) => g.id)).toEqual([UUID])
    })

    it('sets enabled from `changed`, ignoring the inverted result text', async () => {
      vi.mocked(getJson).mockResolvedValue(searchResponse)
      // Upstream answers a disable with "Enabled"-style inverted text.
      vi.mocked(postJson).mockResolvedValue({ result: 'Enabled', changed: true })
      const store = useRoutingStore()

      expect(await store.gateways.toggle.run([UUID], false)).toBe(true)

      expect(postJson).toHaveBeenCalledWith(
        '/routing/settings/toggle_gateway/{uuid}/{enabled}',
        {},
        { uuid: UUID, enabled: '0' }
      )
      expect(store.gatewayApply.pending).toBe(true)
      // The list was never loaded, so the id stands in for the name.
      expect(store.gatewayApply.changes).toContainEqual({
        severity: 'success',
        message: rendersAs(`Gateway ${UUID} disabled. Apply to activate.`),
      })
    })

    it('an unchanged toggle succeeds without marking apply', async () => {
      vi.mocked(getJson).mockResolvedValue(searchResponse)
      vi.mocked(postJson).mockResolvedValue({ result: 'Disabled', changed: false })
      const store = useRoutingStore()
      await store.gateways.list.load()

      expect(await store.gateways.toggle.run([UUID], true)).toBe(true)

      expect(store.gatewayApply.pending).toBe(false)
      expect(bus.emit).toHaveBeenCalledExactlyOnceWith('notify', {
        severity: 'info',
        message: rendersAs('WAN_GW was already enabled.'),
      })
    })

    it('a toggle without `changed` (gateway not found) is a failure', async () => {
      vi.mocked(getJson).mockResolvedValue(searchResponse)
      vi.mocked(postJson).mockResolvedValue({ result: 'failed' })
      const store = useRoutingStore()

      expect(await store.gateways.toggle.run([UUID], true)).toBe(false)
      expect(rendered(store.gateways.toggle.error)).toBe('Could not enable the gateways.')
    })

    it("removes the drawer's gateway by name", async () => {
      vi.mocked(getJson).mockResolvedValue(searchResponse)
      vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
      const store = useRoutingStore()

      expect(await store.gateways.removal.run(UUID, 'WAN_GW')).toBe(true)

      expect(store.gatewayApply.pending).toBe(true)
      expect(store.gatewayApply.changes).toContainEqual({
        severity: 'success',
        message: rendersAs('Gateway WAN_GW removed.'),
      })
    })
  })

  describe('firewall check', () => {
    const check = '/tensense/model/validate/{module}/{controller}/{path}'
    const where = { module: 'routing', controller: 'settings', path: 'gateway_item' }

    it('checks a stored gateway as itself', async () => {
      vi.mocked(getJson).mockResolvedValue(getResponse)
      vi.mocked(postJson).mockResolvedValue({
        result: 'failed',
        validations: {
          'gateway_item.latencyhigh':
            'High latency threshold needs to be higher than low latency threshold.',
        },
      })
      const store = useRoutingStore()
      await store.gateways.editor.open(UUID)

      const form = store.gateways.editor.detail!.form
      expect(await store.gateways.editor.verify!(form)).toEqual({
        latencyhigh: 'High latency threshold needs to be higher than low latency threshold.',
      })
      expect(postJson).toHaveBeenLastCalledWith(
        `${check}/{uuid}`,
        { gateway_item: expect.objectContaining({ name: 'WAN_GW', disabled: '0' }) },
        { ...where, uuid: UUID }
      )
    })

    it('checks a dynamic gateway as a new one, which saving makes it', async () => {
      vi.mocked(getJson).mockResolvedValue(getResponse)
      vi.mocked(postJson).mockResolvedValue({ result: 'ok' })
      const store = useRoutingStore()
      await store.gateways.editor.open('WAN_DHCP6')

      await store.gateways.editor.verify!(store.gateways.editor.detail!.form)
      expect(postJson).toHaveBeenLastCalledWith(
        check,
        { gateway_item: expect.objectContaining({ name: 'WAN_GW' }) },
        where
      )
    })
  })
})
