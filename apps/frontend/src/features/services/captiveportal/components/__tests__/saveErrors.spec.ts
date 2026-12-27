import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Component } from 'vue'
import { getJson, postJson, postSearch } from '@/lib/api'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { recordToasts } from '@/tests/toasts'
import { useCaptivePortalTemplatesStore } from '../../stores/templates'
import { useCaptivePortalVouchersStore } from '../../stores/vouchers'
import GenerateVouchers from '../GenerateVouchers.vue'
import TemplateEditor from '../TemplateEditor.vue'
import VoucherDetail from '../VoucherDetail.vue'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
}))
enableAutoUnmount(afterEach)

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson).mockReset().mockResolvedValue(['Local Database'])
  vi.mocked(postJson).mockReset().mockRejectedValue(new Error('down'))
  vi.mocked(postSearch)
    .mockReset()
    .mockResolvedValue({ rows: [{ uuid: 't1', name: 'Lobby', fileid: 'f1' }] })
})

async function open(component: Component, props: Record<string, string> = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/drawer')
  const wrapper = mount(component, {
    props,
    global: { plugins: [router] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

describe('a failed save in the captive portal’s drawers', () => {
  it.each<[string, Component, string, string, () => unknown]>([
    [
      'generating vouchers',
      GenerateVouchers,
      'captive-portal-vouchers-generate-group',
      'Could not create the vouchers.',
      () => useCaptivePortalVouchersStore().providers.load(),
    ],
    [
      'saving a template',
      TemplateEditor,
      'captive-portal-template-name',
      'The firewall sent an unexpected answer.',
      () => useCaptivePortalTemplatesStore().list.load(),
    ],
  ])('is shown in the form, not in a toast: %s', async (_, component, field, error, load) => {
    const { errors } = recordToasts()
    await load()
    const wrapper = await open(component, component === TemplateEditor ? { id: 't1' } : {})
    const input = wrapper.findAllComponents(TextField).find((one) => one.props('id') === field)!
    await input.setValue('Hall')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(postJson).toHaveBeenCalled()
    expect(wrapper.get('form').text()).toContain(error)
    expect(errors()).toEqual([])
  })

  it('is a toast once the template is gone from the list, and its form with it', async () => {
    const { errors } = recordToasts()
    const { list } = useCaptivePortalTemplatesStore()
    await list.load()
    const wrapper = await open(TemplateEditor, { id: 't1' })
    await wrapper.get('#captive-portal-template-name').setValue('Hall')
    let fail!: (reason: Error) => void
    vi.mocked(postJson).mockReturnValueOnce(new Promise((_, reject) => (fail = reject)))
    await wrapper.get('form').trigger('submit')
    vi.mocked(postSearch).mockResolvedValue({ rows: [] })
    await list.load()
    await flushPromises()
    expect(wrapper.find('form').exists()).toBe(false)
    fail(new Error('down'))
    await flushPromises()
    expect(errors()).toHaveLength(1)
  })
})

describe('a failed expiry of a voucher', () => {
  it('can be tried again once the voucher has left the list and come back', async () => {
    const row = {
      username: 'v1',
      validity: 60,
      starttime: 0,
      endtime: 0,
      expirytime: 0,
      state: 'unused',
    }
    let rows = [row]
    vi.mocked(getJson).mockImplementation(async (path) =>
      String(path).includes('list_vouchers') ? rows : ['one']
    )
    const { list, expire } = useCaptivePortalVouchersStore()
    await list.load()
    const wrapper = await open(VoucherDetail, { id: 'v1' })
    const button = () => wrapper.findComponent(ConfirmingButton)
    button().vm.$emit('confirm')
    await flushPromises()
    expect(expire.error).not.toBeNull()
    expect(button().props('disabled')).toBe(true)
    rows = []
    await list.load()
    await flushPromises()
    expect(button().exists()).toBe(false)
    rows = [row]
    await list.load()
    await flushPromises()
    expect(button().props('disabled')).toBe(false)
  })
})
