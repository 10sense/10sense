import { beforeEach, describe, expect, it, vi } from 'vitest'
import { rendered, rendersAs } from '@/tests/messages'
import type { Message } from '@shared/i18n/message'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders } from 'axios'
import { getJson, postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { useGatewayGroupsStore } from '../gatewayGroups'
import { useGatewayApplyStore } from '../gatewayApply'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

/** The routing stores these tests use. */
const useRoutingStore = () => ({
  groups: useGatewayGroupsStore(),
  gatewayApply: useGatewayApplyStore().apply,
})

const emit = vi.spyOn(bus, 'emit')

beforeEach(() => {
  emit.mockClear()
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset()
  vi.mocked(postJson).mockReset()
})

describe('routing store: gateway groups', () => {
  const options = (...names: string[]) =>
    Object.fromEntries(names.map((n) => [n, { value: n, selected: 0 }]))
  const members = options('WAN', 'LTE')
  const item = {
    gateway_group: {
      name: 'failover',
      item: members,
      item2: members,
      item3: members,
      item4: members,
      item5: members,
      trigger: { down: { value: 'Member Down', selected: 1 } },
      poolopts: { '': { value: 'Default', selected: 1 } },
      descr: '',
    },
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(getJson).mockReset()
    vi.mocked(postJson).mockReset()
  })

  /** Opens a stored group with a gap, a duplicate and a vanished gateway. */
  async function openStored() {
    const row = {
      uuid: 'g1',
      name: 'failover',
      trigger: 'down',
      item2: 'WAN',
      item4: 'LTE,WAN,OLD',
    }
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/routing/group_settings/search' ? { rows: [row] } : item
    )
    const store = useRoutingStore()
    await store.groups.editor.open('g1')
    return store
  }

  it('numbers tiers from 1, one per gateway, and says what saving drops', async () => {
    const store = await openStored()
    expect(store.groups.editor.detail?.form.tiers).toEqual([['WAN'], ['LTE']])
    expect(store.groups.editor.detail?.notices.map(rendered)).toEqual([
      'WAN is in more than one tier. Saving keeps it in Tier 1 only.',
      'OLD is disabled or no longer exists. Saving removes it from this group.',
    ])
  })

  it('writes all five tiers and marks the change as pending', async () => {
    const store = await openStored()
    vi.mocked(postJson).mockResolvedValue({ result: 'saved' })

    expect(
      await store.groups.editor.save({ ...store.groups.editor.detail!.form, tiers: [[], ['LTE']] })
    ).toBe(true)
    expect(vi.mocked(postJson).mock.calls[0]![1]).toMatchObject({
      gateway_group: { item: 'LTE', item2: '', item3: '', item4: '', item5: '' },
    })
    expect(store.gatewayApply.pending).toBe(true)
    expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
      severity: 'success',
      message: rendersAs(
        'Gateway group "failover" saved without OLD, which are disabled or no longer exist. Apply changes to activate.'
      ),
    })
  })

  it('never sends a group without members', async () => {
    const store = await openStored()
    expect(
      await store.groups.editor.save({ ...store.groups.editor.detail!.form, tiers: [[]] })
    ).toBe(false)
    expect(postJson).not.toHaveBeenCalled()
    expect(rendered(store.groups.editor.validations.tiers as Message)).toBe(
      'Add at least one gateway to a tier.'
    )
  })

  it('keeps the group and shows the reason when removal is refused as in use', async () => {
    const store = await openStored()
    const response = {
      status: 500,
      statusText: 'Error',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { errorMessage: 'Gateway group is in use by a firewall rule.' },
    }
    vi.mocked(postJson).mockRejectedValue(
      new AxiosError('failed', '500', undefined, undefined, response)
    )
    // The drawer shows the failure (`RecordRemoval`).
    store.groups.removal.attach()

    expect(await store.groups.removal.run('g1', 'failover')).toBe(false)
    expect(postJson).toHaveBeenCalledWith(
      '/routing/group_settings/del/{uuids}',
      {},
      { uuids: 'g1' }
    )
    expect(rendered(store.groups.removal.error)).toContain(
      'Gateway group is in use by a firewall rule.'
    )
    expect(store.gatewayApply.pending).toBe(false)
    expect(emit).not.toHaveBeenCalled()
  })

  it('removes a group, reloads the list and marks the change pending', async () => {
    const store = await openStored()
    await store.groups.list.load()
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    expect(await store.groups.removal.run('g1', 'failover')).toBe(true)
    expect(store.gatewayApply.pending).toBe(true)
    expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
      severity: 'success',
      message: rendersAs('Gateway group failover removed.'),
    })
  })

  it('folds tier field errors into one tiers message', async () => {
    const store = await openStored()
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'gateway_group.item3': 'Gateway is down.' },
    })
    expect(await store.groups.editor.save(store.groups.editor.detail!.form)).toBe(false)
    expect(store.groups.editor.validations).toEqual({ tiers: 'Gateway is down.' })
  })

  it('has the firewall check the group, tiers numbered from 1', async () => {
    const store = await openStored()
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'gateway_group.item': 'At least one tier must be set.' },
    })
    const form = { ...store.groups.editor.detail!.form, tiers: [[], ['LTE']] }

    expect(await store.groups.editor.verify!(form)).toEqual({
      tiers: 'At least one tier must be set.',
    })
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { gateway_group: expect.objectContaining({ item: 'LTE', item2: '' }) },
      { module: 'routing', controller: 'group_settings', path: 'gateway_group', uuid: 'g1' }
    )
  })

  it('refuses a group without members itself, which the firewall would keep', async () => {
    const store = await openStored()
    const form = { ...store.groups.editor.detail!.form, tiers: [[]] }

    expect(rendered(store.groups.editor.validator!.check(form).tiers)).toBe(
      'Add at least one gateway to a tier.'
    )
    expect(store.groups.editor.validator!.check(store.groups.editor.detail!.form)).toEqual({})
  })
})
