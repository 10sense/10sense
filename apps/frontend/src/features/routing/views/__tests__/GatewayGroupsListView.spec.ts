import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { text, type Message } from '@shared/i18n/message'
import { flushPromises, mount } from '@vue/test-utils'
import { reactive } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { bus } from '@/lib/bus'
import GatewayGroupsListView from '../GatewayGroupsListView.vue'

// The store is mocked: this tests how the list presents what the store says.
const store = vi.hoisted(() => ({ current: null as unknown }))
vi.mock('../../stores/gatewayGroups', () => ({
  useGatewayGroupsStore: () => (store.current as ReturnType<typeof makeStore>).groups,
}))
vi.mock('../../stores/gatewayApply', () => ({
  useGatewayApplyStore: () => ({
    apply: (store.current as ReturnType<typeof makeStore>).gatewayApply,
  }),
}))

const group = {
  id: 'g1',
  name: 'FAILOVER',
  description: '',
  triggerLabel: 'Member down',
  poolLabel: null,
  tiers: [
    {
      tier: 1,
      members: [
        {
          name: 'WAN_GW',
          status: { text: 'Online' },
          severity: 'success',
          loss: '0 %',
          delay: '1 ms',
          stddev: '0',
        },
      ],
    },
  ],
}

function makeStore() {
  return {
    groups: {
      list: reactive({
        rows: [] as unknown[],
        loading: false,
        error: null as Message[] | null,
        empty: false as boolean | null,
        load: vi.fn(async () => {}),
      }),
    },
    gatewayApply: reactive({ pending: false, applying: false, error: null, apply: vi.fn() }),
  }
}

let mock: ReturnType<typeof makeStore>
async function mountList() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/routing/gateway-groups')
  const wrapper = mount(GatewayGroupsListView, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return { wrapper, router }
}

beforeEach(() => {
  document.body.innerHTML = ''
  mock = makeStore()
  store.current = mock
})

describe('GatewayGroupsListView', () => {
  it('loads on mount and links each row to its drawer', async () => {
    mock.groups.list.rows = [group]
    const { wrapper, router } = await mountList()
    expect(mock.groups.list.load).toHaveBeenCalledTimes(1)

    const link = [...document.body.querySelectorAll('a')].find((a) =>
      a.textContent?.includes('FAILOVER')
    )!
    expect(link.getAttribute('href')).toBe('/routing/gateway-groups/edit/g1')
    link.click()
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/routing/gateway-groups/edit/g1')
    wrapper.unmount()
  })

  it('reports a load error above the list, and reloads on Retry and when the firewall answers again', async () => {
    const notify = vi.fn()
    bus.on('notify', notify)
    onTestFinished(() => bus.off('notify', notify))
    mock.groups.list.error = [text('Could not load gateway groups')]
    // What the list says after a first load that failed.
    mock.groups.list.empty = null
    const { wrapper } = await mountList()
    const alerts = wrapper.findAll('[role="alert"]').filter((alert) => alert.text() !== '')
    expect(alerts.map((alert) => alert.text())).toEqual([
      expect.stringContaining('Could not load gateway groups'),
    ])
    expect(notify).not.toHaveBeenCalled()
    expect(document.body.textContent).not.toContain('No gateway groups configured.')
    expect(wrapper.find('table').exists()).toBe(false)

    await alerts[0]!
      .findAll('button')
      .find((b) => b.text() === 'Retry')!
      .trigger('click')
    expect(mock.groups.list.load).toHaveBeenCalledTimes(2)

    bus.emit('api:restored')
    await flushPromises()
    expect(mock.groups.list.load).toHaveBeenCalledTimes(3)
    wrapper.unmount()
  })
})
