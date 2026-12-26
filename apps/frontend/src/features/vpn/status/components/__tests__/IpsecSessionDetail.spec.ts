import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import { useIpsecSessionsStore } from '../../stores/ipsecSessions'
import IpsecSessionDetail from '../IpsecSessionDetail.vue'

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
  const wrapper = mount(IpsecSessionDetail, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper.findAllComponents(IpAddressLabel).map((label) => label.props())
}

describe('IpsecSessionDetail', () => {
  it('gives each end its own identity', async () => {
    vi.mocked(getJson).mockResolvedValue({
      rows: [
        {
          name: 'c1',
          connected: false,
          phase1desc: 'office',
          'local-id': 'fw.example',
          'local-addrs': '192.0.2.1',
          'remote-id': 'branch.example',
          'remote-addrs': '198.51.100.1',
        },
      ],
    })
    await useIpsecSessionsStore().list.load()
    const shared = { name: 'vpn-peer', description: 'office' }
    expect(await labels('c1')).toMatchObject([
      { address: '192.0.2.1', context: { ...shared, identity: 'fw.example' } },
      { address: '198.51.100.1', context: { ...shared, identity: 'branch.example' } },
    ])
  })

  it('knows neither an unnamed connection nor a peer that may be anyone', async () => {
    vi.mocked(getJson).mockResolvedValue({
      rows: [{ name: 'c1', connected: false, 'remote-id': '%any', 'remote-addrs': '%any' }],
    })
    await useIpsecSessionsStore().list.load()
    const remote = (await labels('c1')).at(-1)
    expect(remote?.context).toStrictEqual({ name: 'vpn-peer' })
  })
})
