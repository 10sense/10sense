import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Component } from 'vue'
import { getJson, postJson, postSearch } from '@/lib/api'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { isHeld, saveButton, typeInto, verified } from '@/tests/saveButton'
import { useKeaLeases6Store } from '../../stores/leases'
import { useKeaReservations6Store } from '../../stores/reservations'
import { useKeaServiceStore } from '../../../stores/service'
import ReservationsView from '../../views/ReservationsView.vue'
import LeaseDetail from '../LeaseDetail.vue'
import ReservationEditor from '../ReservationEditor.vue'
import SubnetEditor from '../SubnetEditor.vue'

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

const field = (key: string) =>
  wrapper
    .findAllComponents(TextField)
    .find((control) => control.props('id') === `kea6-reservation-${key}`)!
async function enter(key: string, value: string) {
  const control =
    key === 'subnet'
      ? wrapper
          .findAllComponents(SelectField)
          .find((select) => select.props('id') === 'kea6-reservation-subnet')!
      : field(key)
  control.vm.$emit('update:modelValue', value)
  await flushPromises()
}
const isCheck = (path: unknown) => String(path).startsWith('/tensense/model/')

const addressFields = () =>
  wrapper
    .findAllComponents(TextField)
    .map((field) => String(field.props('id')).replace('kea6-reservation-', ''))
    .filter((key) => ['ip_address', 'ip_address_suffix', 'prefix'].includes(key))

describe('a reservation', () => {
  it('takes a suffix in a dynamic subnet, else an address and prefix', async () => {
    await open(ReservationEditor)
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
    await open(ReservationEditor, undefined, { subnet: 'dynamic', ip_address_suffix: '::1a4' })
    expect(addressFields()).toEqual(['ip_address_suffix'])
    expect(
      wrapper
        .findAllComponents(TextField)
        .find((field) => field.props('id') === 'kea6-reservation-ip_address_suffix')!
        .props('modelValue')
    ).toBe('::1a4')
  })
})

describe('Save of a new reservation', () => {
  it('can be pressed at once when it was opened from a lease', async () => {
    vi.mocked(postJson).mockImplementation(async (path) => ({
      result: isCheck(path) ? 'ok' : 'saved',
    }))
    await open(ReservationEditor, undefined, {
      subnet: 'static',
      ip_address: '2001:db8:10::5',
      duid: '00:01',
    })
    await verified()
    expect(isHeld()).toBe(false)
    saveButton().click()
    await flushPromises()
    const saves = vi.mocked(postJson).mock.calls.filter(([path]) => !isCheck(path))
    expect(saves).toEqual([
      [
        '/kea/dhcpv6/add_reservation',
        {
          reservation: expect.objectContaining({
            subnet: 'static',
            ip_address: '2001:db8:10::5',
            duid: '00:01',
          }),
        },
      ],
    ])
  })

  it('waits for an edit when it was not', async () => {
    await open(ReservationEditor)
    expect(isHeld()).toBe(true)
    await enter('hostname', 'printer')
    await verified()
    expect(isHeld()).toBe(false)
  })
})

describe('a reservation moved to a dynamic subnet', () => {
  it('drops the message of a save refused in the other', async () => {
    vi.mocked(postJson).mockImplementation(async (path) =>
      isCheck(path)
        ? { result: 'ok' }
        : {
            result: 'failed',
            validations: { 'reservation.ip_address': 'Address not in specified subnet' },
          }
    )
    await open(ReservationEditor)
    await enter('hostname', 'printer')
    await verified()
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(field('ip_address').props('error')).toBe('Address not in specified subnet')
    await enter('subnet', 'dynamic')
    expect(addressFields()).toEqual(['ip_address_suffix'])
  })

  it('is named by its suffix, not the address left from the other', async () => {
    vi.mocked(postJson).mockImplementation(async (path) => ({
      result: isCheck(path) ? 'ok' : 'saved',
    }))
    await open(ReservationEditor, undefined, { subnet: 'static', ip_address: '2001:db8:10::5' })
    const mark = vi.spyOn(useKeaServiceStore().apply, 'mark')
    await enter('subnet', 'dynamic')
    await enter('ip_address_suffix', '::7')
    await verified()
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(JSON.stringify(mark.mock.calls)).toContain('"name":"::7"')
  })

  it('shows every address field, and what the firewall asks, when the subnets do not load', async () => {
    vi.useFakeTimers()
    try {
      const required = 'An IP address suffix is required for dynamic prefix subnets.'
      vi.mocked(postSearch).mockRejectedValue(new Error('down'))
      await open(ReservationEditor)
      vi.mocked(postJson).mockResolvedValue({
        result: 'failed',
        validations: { 'reservation.ip_address_suffix': required },
      })
      await enter('subnet', 'dynamic')
      expect(addressFields()).toEqual(['ip_address', 'ip_address_suffix', 'prefix'])
      await vi.advanceTimersByTimeAsync(1000)
      expect(field('ip_address_suffix').props('error')).toBe(required)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('the reservations list', () => {
  it('shows a suffix as the address, and finds it', async () => {
    vi.mocked(postSearch).mockResolvedValue({
      rows: [
        { uuid: 'r1', subnet: 'dynamic', ip_address_suffix: '::abcd', hostname: 'printer' },
        { uuid: 'r2', subnet: 'static', ip_address: '2001:db8:10::5', hostname: 'laptop' },
      ],
    })
    await open(ReservationsView, undefined, { search: '::ABCD' })
    expect(useKeaReservations6Store().list.rows).toHaveLength(2)
    expect(wrapper.find('tbody').text()).toContain('::abcd')
    expect(wrapper.find('tbody').text()).toContain('printer')
    expect(wrapper.find('tbody').text()).not.toContain('laptop')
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
  it('hides the prefix and pools with the messages of a refused save', async () => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      String(path).includes('subnet')
        ? { subnet6: { subnet: '2001:db8:10::1/64', pools: 'x', dynamic_prefix: '0' } }
        : { dhcpv6: { general: {}, lexpire: {}, ha: {} } }
    )
    vi.mocked(postJson).mockImplementation(async (path) =>
      isCheck(path)
        ? { result: 'ok' }
        : {
            result: 'failed',
            validations: { 'subnet6.subnet': 'Invalid subnet.', 'subnet6.pools': 'Invalid pool.' },
          }
    )
    await open(SubnetEditor)
    await typeInto(document.getElementById('kea6-subnet-description'), 'Lab')
    await verified()
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(document.body.textContent).toContain('Invalid pool.')
    wrapper
      .findAllComponents(CheckField)
      .find((check) => check.props('id') === 'kea6-subnet-dynamic_prefix')!
      .vm.$emit('update:modelValue', true)
    await flushPromises()
    expect(document.getElementById('kea6-subnet-subnet')).toBeNull()
    expect(document.getElementById('kea6-subnet-pools')).toBeNull()
  })

  it.each([
    [undefined, false],
    ['dynamic', true],
  ])('of id %s is fixed: %s', async (id, fixed) => {
    await open(SubnetEditor, id)
    const field = wrapper
      .findAllComponents(CheckField)
      .find((check) => check.props('id') === 'kea6-subnet-dynamic_prefix')!
    expect(field.props('disabled')).toBe(fixed)
  })
})
