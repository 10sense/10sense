import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { reactive } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { saveButton, typeInto } from '@/tests/saveButton'
import GatewayGroupEditor from '../GatewayGroupEditor.vue'

// The store is mocked: this tests how the drawer presents what the store says.
const store = vi.hoisted(() => ({ current: null as unknown }))
type State = ReturnType<typeof makeStore>['state']
vi.mock('../../stores/gatewayGroups', () => ({
  MAX_TIERS: 5,
  useGatewayGroupsStore: () => (store.current as State).groups,
}))
vi.mock('../../stores/gateways', () => ({
  useGatewaysStore: () => (store.current as State).gateways,
}))

const form = { name: 'WANGW', tiers: [['WAN_GW']], trigger: '0', poolopts: '', descr: '' }

function makeStore() {
  const editor = reactive({
    detail: null as unknown,
    loading: false,
    loadError: null as string | null,
    validations: {} as Record<string, string>,
    saving: false,
    saveError: null as string | null,
    open: vi.fn(async () => {
      editor.detail = {
        id: null,
        form,
        options: {
          gateways: [{ value: 'WAN_GW', label: 'WAN_GW' }],
          trigger: [{ value: '0', label: 'Member down' }],
          poolopts: [{ value: '', label: 'Default' }],
        },
        notices: [],
      }
    }),
    validator: null,
    save: vi.fn(async () => false),
    close: vi.fn(),
  })
  const removal = reactive({
    busy: false,
    running: null,
    calls: 0,
    error: null,
    run: vi.fn(),
    clear: vi.fn(),
  })
  return {
    editor,
    state: {
      groups: { editor, removal },
      gateways: { list: reactive({ rows: [], load: vi.fn() }) },
    },
  }
}

async function mountDrawer() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/routing/gateway-groups/create')
  const wrapper = mount(GatewayGroupEditor, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return { wrapper, router }
}

let mock: ReturnType<typeof makeStore>
beforeEach(() => {
  document.body.innerHTML = ''
  mock = makeStore()
  store.current = mock.state
})

describe('GatewayGroupEditor', () => {
  it('shows field errors after a rejected save, and stays open', async () => {
    mock.editor.save.mockImplementation(async () => {
      mock.editor.validations = { name: 'A gateway group with this name exists.' }
      return false
    })
    const { wrapper, router } = await mountDrawer()

    await typeInto(document.querySelector('#group-name'), 'WANGW2')
    document.body.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()

    expect(mock.editor.save).toHaveBeenCalledWith({ ...form, name: 'WANGW2' }, [])
    const name = document.body.querySelector<HTMLInputElement>('#group-name')!
    expect(name.getAttribute('aria-invalid')).toBe('true')
    expect(document.body.textContent).toContain('A gateway group with this name exists.')
    expect(router.currentRoute.value.path).toBe('/routing/gateway-groups/create')
    wrapper.unmount()
  })

  it('closes to the list after a successful save', async () => {
    mock.editor.save.mockImplementation(async () => true)
    const { wrapper, router } = await mountDrawer()
    await typeInto(document.querySelector('#group-name'), 'WANGW2')
    document.body.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/routing/gateway-groups')
    wrapper.unmount()
  })

  it('goes to the tier on Save without members, also when there is no gateway to add', async () => {
    const message = 'Add at least one gateway.'
    mock.editor.open.mockImplementation(async () => {
      mock.editor.detail = {
        id: null,
        form: { ...form, tiers: [[]] },
        options: { gateways: [], trigger: [], poolopts: [] },
        notices: [],
      }
    })
    Object.assign(mock.editor, { verify: async () => ({ tiers: message }) })
    const { wrapper } = await mountDrawer()
    expect(document.querySelector<HTMLButtonElement>('#group-add-1')!.disabled).toBe(true)

    saveButton().click()
    const tier = document.querySelector('[role=group][aria-labelledby=group-tier-1]')!
    await vi.waitFor(() => expect(document.activeElement).toBe(tier))
    expect(tier.getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(tier.getAttribute('aria-describedby')!)?.textContent).toContain(
      message
    )
    expect(mock.editor.save).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
