import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { useGatewaysStore } from '../../stores/gateways'
import GatewaysListView from '../GatewaysListView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

const UUID = '6b0f4b5e-5a0e-4a8e-9a43-0f1f3d6c2a11'
const OTHER = '0d7e8f60-3b6a-4c1e-8f0a-9a1b2c3d4e5f'

// Shapes as SettingsController returns them (see gateway.dto.ts).
const stored = (uuid: string, name: string) => ({
  uuid,
  name,
  interface_descr: 'WAN',
  gateway: '10.11.70.1',
  defaultgw: false,
  disabled: false,
  virtual: false,
  ipprotocol: 'inet',
  priority: '255',
  status: 'Online',
  label_class: 'fa fa-plug text-success',
  delay: '1.2 ms',
  stddev: '0.1 ms',
  loss: '0.0 %',
})
const searchResponse = {
  rows: [
    stored(UUID, 'WAN_GW'),
    stored(OTHER, 'BACKUP_GW'),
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

async function mountList() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/routing/gateways')
  const wrapper = mount(GatewaysListView, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return { wrapper, router }
}

const button = (label: string) =>
  [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!
const bodyRows = () => [...document.body.querySelectorAll<HTMLElement>('tbody tr')]
const rowOf = (name: string) => bodyRows().find((tr) => tr.textContent?.includes(name))!
const checkbox = (row: HTMLElement) => row.querySelector<HTMLInputElement>('input[type=checkbox]')!

async function manage() {
  button('Manage').click()
  await flushPromises()
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(searchResponse)
})

describe('GatewaysListView', () => {
  it('links each gateway to its drawer, without checkboxes', async () => {
    const { router } = await mountList()
    expect(document.body.querySelector('input[type=checkbox]')).toBeNull()
    rowOf('WAN_GW').querySelector('a')!.click()
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(`/routing/gateways/edit/${UUID}`)
  })

  it('keeps the dynamic gateways listed while managing, but they cannot be chosen', async () => {
    const { router } = await mountList()
    await manage()
    expect(bodyRows()).toHaveLength(3)
    expect(checkbox(rowOf('WAN_DHCP6')).disabled).toBe(true)
    expect(rowOf('WAN_GW').querySelector('a')).toBeNull()

    rowOf('WAN_DHCP6').click()
    rowOf('WAN_GW').click()
    await flushPromises()
    expect(useGatewaysStore().selection.ids).toEqual([UUID])
    expect(router.currentRoute.value.path).toBe('/routing/gateways')
  })

  it('selects every gateway that can be chosen with select-all', async () => {
    await mountList()
    await manage()
    document.body.querySelector<HTMLInputElement>('thead input[type=checkbox]')!.click()
    await flushPromises()
    expect([...useGatewaysStore().selection.ids].sort()).toEqual([UUID, OTHER].sort())
  })

  it('sorts round-trip times by their number', async () => {
    const rtt = (name: string, delay: string) => ({ ...stored(name, name), delay })
    vi.mocked(getJson).mockResolvedValue({
      rows: [rtt('A', '9.8 ms'), rtt('B', '100.5 ms'), rtt('C', '10.2 ms')],
    })
    await mountList()
    const header = [...document.body.querySelectorAll<HTMLElement>('thead th')].find((th) =>
      th.textContent?.includes('RTT')
    )!
    header.querySelector<HTMLElement>('.v-data-table-header__content')!.click()
    await flushPromises()
    const names = bodyRows().map((tr) => tr.querySelector('a')!.textContent?.trim())
    expect(names).toEqual(['A', 'C', 'B'])
  })

  it('disables the chosen gateways', async () => {
    await mountList()
    const store = useGatewaysStore()
    const run = vi.spyOn(store.toggle, 'run').mockResolvedValue(true)
    await manage()
    checkbox(rowOf('BACKUP_GW')).click()
    await flushPromises()
    button('Disable').click()
    expect(run).toHaveBeenCalledExactlyOnceWith([OTHER], false)
  })
})
