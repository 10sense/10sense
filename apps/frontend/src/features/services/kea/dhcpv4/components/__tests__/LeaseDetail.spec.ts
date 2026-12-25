import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { postSearch } from '@/lib/api'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import { useKeaLeases4Store } from '../../stores/leases'
import LeaseDetail from '../LeaseDetail.vue'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
  postSearch: vi.fn(),
}))
enableAutoUnmount(afterEach)

beforeEach(() => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
})

async function labels(id: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/')
  const wrapper = mount(LeaseDetail, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper.findAllComponents(IpAddressLabel).map((label) => label.props())
}

describe('LeaseDetail', () => {
  it('tells the address label what the lease says about the client, and no more', async () => {
    vi.mocked(postSearch).mockResolvedValue({
      rows: [
        {
          address: '10.0.0.10',
          hwaddr: 'bc:24:11:00:00:10',
          mac_info: 'Proxmox',
          client_id: '',
          valid_lifetime: 4000,
          expire: 1_800_004_000,
          hostname: 'nas',
          state: 0,
          if_descr: 'LAN',
          subnet_uuid: 'subnet-1',
          is_reserved: [],
        },
      ],
    })
    await useKeaLeases4Store().list.load()
    const [label] = await labels('10.0.0.10')
    expect(label?.context).toStrictEqual({
      name: 'address',
      hostname: 'nas',
      mac: 'bc:24:11:00:00:10',
      vendor: 'Proxmox',
      interfaceName: 'LAN',
    })
  })
})
