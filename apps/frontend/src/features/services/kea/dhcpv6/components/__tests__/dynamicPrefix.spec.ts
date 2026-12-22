import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Component } from 'vue'
import { getJson, postJson, postSearch } from '@/lib/api'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useKeaLeases6Store } from '../../stores/leases'
import LeaseDetail from '../LeaseDetail.vue'
import ReservationDetail from '../ReservationDetail.vue'
import SubnetDetail from '../SubnetDetail.vue'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
}))
enableAutoUnmount(afterEach)

const reservation = {
  subnet: {
    static: { value: 'lan 2001:db8:10::/64', selected: 1 },
    dynamic: { value: 'opt1', selected: 0 },
  },
  ip_address: '',
  ip_address_suffix: '',
  prefix: '',
}
const lease = {
  address: '2001:db8:20::1a4',
  prefix_len: 128,
  type: 'IA_NA',
  duid: '00:01',
  subnet_uuid: 'dynamic',
  dynamic_prefix: true,
  ip_address_suffix: '::1a4',
  is_reserved: [],
}
let leases: Record<string, unknown>[]

beforeEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
  leases = [lease]
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      String(path).includes('reservation')
        ? { reservation }
        : String(path).includes('subnet')
          ? { subnet6: { subnet: '', dynamic_prefix: '1', option_data: {} } }
          : { dhcpv6: { general: {}, lexpire: {}, ha: {} } }
    )
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'ok' })
  vi.mocked(postSearch)
    .mockReset()
    .mockImplementation(async (path) => ({
      rows: String(path).includes('leases6')
        ? leases
        : [
            { uuid: 'static', subnet: '2001:db8:10::/64', dynamic_prefix: '0' },
            { uuid: 'dynamic', subnet: '', dynamic_prefix: '1' },
          ],
    }))
})

let wrapper: VueWrapper

async function open(component: Component, id?: string, query: Record<string, string> = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push({ path: '/drawer', query })
  if (component === LeaseDetail) await useKeaLeases6Store().list.load()
  wrapper = mount(component, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return router
}

const addressFields = () =>
  wrapper
    .findAllComponents(TextField)
    .map((field) => String(field.props('id')).replace('kea6-reservation-', ''))
    .filter((key) => ['ip_address', 'ip_address_suffix', 'prefix'].includes(key))

describe('a reservation', () => {
  it('takes a suffix in a dynamic subnet, else an address and prefix', async () => {
    await open(ReservationDetail)
    expect(addressFields()).toEqual(['ip_address', 'prefix'])
    const subnet = wrapper
      .findAllComponents(SelectField)
      .find((field) => field.props('id') === 'kea6-reservation-subnet')!
    subnet.vm.$emit('update:modelValue', 'dynamic')
    await flushPromises()
    expect(addressFields()).toEqual(['ip_address_suffix'])
    subnet.vm.$emit('update:modelValue', 'static')
    await flushPromises()
    expect(addressFields()).toEqual(['ip_address', 'prefix'])
  })

  it("starts with a lease's suffix", async () => {
    await open(ReservationDetail, undefined, { subnet: 'dynamic', ip_address_suffix: '::1a4' })
    expect(addressFields()).toEqual(['ip_address_suffix'])
    expect(
      wrapper
        .findAllComponents(TextField)
        .find((field) => field.props('id') === 'kea6-reservation-ip_address_suffix')!
        .props('modelValue')
    ).toBe('::1a4')
  })
})

describe('a lease in a dynamic subnet', () => {
  const addButton = () =>
    [...document.querySelectorAll<HTMLElement>('button')].find((button) =>
      button.textContent?.includes('Add reservation')
    )

  it('is reserved by its suffix', async () => {
    const router = await open(LeaseDetail, lease.address)
    addButton()!.click()
    await flushPromises()
    document.querySelector<HTMLElement>('[role="menuitem"]')!.click()
    await flushPromises()
    expect(router.currentRoute.value.query).toMatchObject({
      subnet: 'dynamic',
      ip_address_suffix: '::1a4',
      duid: '00:01',
    })
    expect(router.currentRoute.value.query).not.toHaveProperty('ip_address')
  })

  it('offers no reservation of a delegated prefix', async () => {
    leases = [{ ...lease, type: 'IA_PD', prefix_len: 60, ip_address_suffix: '' }]
    await open(LeaseDetail, lease.address)
    expect(document.body.textContent).toContain(lease.address)
    expect(addButton()).toBeUndefined()
  })
})

describe('the dynamic prefix of a subnet', () => {
  it.each([
    [undefined, false],
    ['dynamic', true],
  ])('of id %s is fixed: %s', async (id, fixed) => {
    await open(SubnetDetail, id)
    const field = wrapper
      .findAllComponents(CheckField)
      .find((check) => check.props('id') === 'kea6-subnet-dynamic_prefix')!
    expect(field.props('disabled')).toBe(fixed)
  })
})
