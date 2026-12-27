import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { hasUnsavedChanges } from '@/tests/unsavedChanges'
import { getJson, postJson } from '@/lib/api'
import SelectField from '@/features/app/components/form/SelectField.vue'
import { inShell } from '@/tests/reconfigureShell'
import { servicesPaths } from '../../../paths'
import VouchersView from '../../views/VouchersView.vue'
import { useCaptivePortalVouchersStore } from '../../stores/vouchers'
import GenerateVouchers from '../GenerateVouchers.vue'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
  postJson: vi.fn(),
}))
vi.mock('@/lib/download', () => ({ saveText: vi.fn() }))
enableAutoUnmount(afterEach)

/** With a voucher in its list, the page has its toolbar. */
const listed = {
  username: 'v0',
  validity: 60,
  starttime: 0,
  endtime: 0,
  expirytime: 0,
  state: 'unused',
}

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(postJson).mockReset()
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (path.includes('list_providers')) return ['Vouchers A', 'Vouchers B']
      return path.includes('list_voucher_groups') ? ['Guests'] : [listed]
    })
})

/** The drawer over the vouchers page, which stays mounted under it. */
const Page = defineComponent({
  components: { VouchersView, GenerateVouchers },
  template: '<VouchersView /><GenerateVouchers />',
})

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(`${servicesPaths.captivePortalVouchers}/create`)
  const wrapper = mount(inShell(Page), {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  const drawer = wrapper.findComponent(GenerateVouchers)
  return {
    router,
    drawer,
    group: () => drawer.get('input[id$="-group"]'),
    dirty: () => hasUnsavedChanges(drawer),
  }
}

it('has unsaved edits while a field differs from how it opened', async () => {
  const { group, dirty } = await open()
  expect(dirty()).toBe(false)
  await group().setValue('Lobby')
  expect(dirty()).toBe(true)
  await group().setValue('')
  expect(dirty()).toBe(false)
})

it('keeps its form while the voucher servers are asked for again', async () => {
  const { drawer, group } = await open()
  const input = group().element
  const asked = () =>
    vi.mocked(getJson).mock.calls.filter(([path]) => path.includes('list_providers')).length
  expect(asked()).toBe(1)
  let answer!: (value: unknown) => void
  vi.mocked(getJson).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
  useCaptivePortalVouchersStore().choose('Vouchers B')
  await flushPromises()
  expect(asked()).toBe(2)
  expect(drawer.element.contains(input)).toBe(true)
  answer(['Vouchers A', 'Vouchers B'])
  await flushPromises()
  expect(drawer.element.contains(input)).toBe(true)
})

it('keeps its form when asking for the voucher servers again fails', async () => {
  const { drawer, group } = await open()
  await group().setValue('Lobby')
  vi.mocked(getJson).mockRejectedValueOnce(new Error('down'))
  useCaptivePortalVouchersStore().choose('Vouchers B')
  await flushPromises()
  expect(useCaptivePortalVouchersStore().providers.error).not.toBeNull()
  expect((group().element as HTMLInputElement).value).toBe('Lobby')
  // A failed save shows in the form that is still there.
  vi.mocked(postJson).mockRejectedValue(new Error('down'))
  await drawer.get('form').trigger('submit')
  await flushPromises()
  expect(drawer.get('form').text()).toContain('Could not create the vouchers.')
})

it('asks again when the page could not load the voucher servers', async () => {
  vi.mocked(getJson).mockRejectedValueOnce(new Error('down'))
  const store = useCaptivePortalVouchersStore()
  await store.list.load()
  expect(store.providers.data).toBeNull()
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  const wrapper = mount(inShell(GenerateVouchers), {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  expect(wrapper.find('form').exists()).toBe(true)
  expect(store.list.error).toBeNull()
})

it('does not go over to another voucher server when its own is gone', async () => {
  const { drawer, group } = await open()
  await group().setValue('Lobby')
  const store = useCaptivePortalVouchersStore()
  vi.mocked(getJson).mockImplementation(async (path) =>
    path.includes('list_providers') ? ['Vouchers B'] : []
  )
  await store.list.load()
  await flushPromises()
  await drawer.get('form').trigger('submit')
  expect(postJson).not.toHaveBeenCalled()
  // The user chooses the one that is left.
  const select = drawer
    .findAllComponents(SelectField)
    .find((one) => one.props('id') === 'captive-portal-vouchers-generate-provider')!
  expect(select.props('modelValue')).toBe('')
  vi.mocked(postJson).mockResolvedValue(vouchers)
  select.vm.$emit('update:modelValue', 'Vouchers B')
  await flushPromises()
  await drawer.get('form').trigger('submit')
  await flushPromises()
  expect(vi.mocked(postJson).mock.calls[0]?.[2]).toEqual({ provider: 'Vouchers B' })
})

it('shares no element id with the page under it', async () => {
  const { drawer } = await open()
  // The page has a voucher server and a group to choose, as the drawer does.
  for (const field of ['provider', 'group']) {
    const select = document.getElementById(`captive-portal-vouchers-${field}`)
    expect(select && !drawer.element.contains(select)).toBe(true)
  }
  const ids = [...drawer.element.querySelectorAll('[id]')].map(({ id }) => id)
  expect(ids.filter((id) => document.querySelectorAll(`[id="${id}"]`).length > 1)).toEqual([])
  expect(ids).toContain('captive-portal-vouchers-generate-provider')
})

const vouchers = [
  { username: 'v1', password: 'p', vouchergroup: 'Lobby', expirytime: 0, validity: 14400 },
]

it('closes once the vouchers are generated', async () => {
  vi.mocked(postJson).mockResolvedValue(vouchers)
  const { router, drawer, group } = await open()
  await group().setValue('Lobby')
  await drawer.get('form').trigger('submit')
  await flushPromises()
  expect(router.currentRoute.value.path).toBe(servicesPaths.captivePortalVouchers)
})

it('leaves the user where they went while the vouchers were generated', async () => {
  let answer!: (value: unknown) => void
  vi.mocked(postJson).mockReturnValue(new Promise((resolve) => (answer = resolve)))
  const { router, drawer, group } = await open()
  await group().setValue('Lobby')
  await drawer.get('form').trigger('submit')
  expect(postJson).toHaveBeenCalled()
  await router.push('/elsewhere')
  answer(vouchers)
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/elsewhere')
})
