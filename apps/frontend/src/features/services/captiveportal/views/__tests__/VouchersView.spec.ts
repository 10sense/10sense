import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import { inShell } from '@/tests/reconfigureShell'
import VouchersView from '../VouchersView.vue'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
  postJson: vi.fn(),
}))
enableAutoUnmount(afterEach)

const voucher = (username: string, state: string) => ({
  username,
  validity: 60,
  starttime: 0,
  endtime: 0,
  expirytime: 0,
  state,
})

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(postJson).mockReset()
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (path.includes('list_providers')) return ['Vouchers']
      if (path.includes('list_voucher_groups')) return ['Guests']
      return [voucher('v1', 'unused'), voucher('v2', 'expired')]
    })
})

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  const wrapper = mount(inShell(VouchersView), {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  const expiring = () =>
    wrapper
      .findAllComponents(ConfirmingButton)
      .filter((one) => one.find('button[aria-label^="Expire voucher "]').exists())
  return { wrapper, expiring }
}

it('expires a voucher from its row, unless it has expired', async () => {
  vi.mocked(postJson).mockResolvedValue({ status: 'ok' })
  const { expiring } = await open()
  expect(expiring().map((one) => one.get('button').attributes('aria-label'))).toEqual([
    'Expire voucher v1',
  ])
  expiring()[0]!.vm.$emit('confirm')
  await flushPromises()
  expect(postJson).toHaveBeenCalledExactlyOnceWith(
    '/captiveportal/voucher/expire_voucher/{provider}',
    { username: 'v1' },
    { provider: 'Vouchers' }
  )
})

it('says above the list why a voucher did not expire', async () => {
  vi.mocked(postJson).mockRejectedValue(new Error('down'))
  const { wrapper, expiring } = await open()
  expiring()[0]!.vm.$emit('confirm')
  await flushPromises()
  expect(wrapper.text()).toContain('Could not expire v1.')
})

it('says how soon a voucher expires', async () => {
  const inThreeHours = Math.floor(Date.now() / 1000) + 3 * 3600 + 60
  vi.mocked(getJson).mockImplementation(async (path) => {
    if (path.includes('list_providers')) return ['Vouchers']
    if (path.includes('list_voucher_groups')) return ['Guests']
    return [{ ...voucher('v1', 'unused'), expirytime: inThreeHours }, voucher('v2', 'unused')]
  })
  const { wrapper } = await open()
  expect(wrapper.findAll('time').map((one) => one.text())).toEqual(['in 3 hours'])
  expect(wrapper.text()).toContain('Never')
})
