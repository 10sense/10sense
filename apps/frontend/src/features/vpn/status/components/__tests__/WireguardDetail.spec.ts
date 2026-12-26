import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { useWireguardStatusStore } from '../../stores/wireguard'
import WireguardDetail from '../WireguardDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))
enableAutoUnmount(afterEach)

const wg = { if: 'wg1', 'public-key': 'abc=' }

beforeEach(async () => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(getJson)
    .mockReset()
    .mockResolvedValue({
      rows: [
        { ...wg, type: 'interface', status: 'up', endpoint: '17000' },
        {
          ...wg,
          type: 'peer',
          endpoint: '192.0.2.1:51820',
          'allowed-ips': '10.0.0.2/32',
          'latest-handshake-age': null,
        },
      ],
    })
  await useWireguardStatusStore().list.load()
})

async function mountDrawer(kind: 'instance' | 'peer') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/')
  const { id } = useWireguardStatusStore().list.rows.find((row) => row.kind === kind)!
  mount(WireguardDetail, { props: { id }, attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
  const drawer = document.querySelector('.route-drawer')!
  return {
    text: drawer.textContent,
    codes: [...drawer.querySelectorAll('code')].map((code) => code.textContent),
  }
}

describe('WireguardDetail', () => {
  it("marks a peer's endpoint and allowed IPs as addresses", async () => {
    const { codes } = await mountDrawer('peer')
    expect(codes).toEqual(['192.0.2.1:51820', '10.0.0.2/32'])
  })

  it("does not take an instance's listen port for an address", async () => {
    const { text, codes } = await mountDrawer('instance')
    expect(text).toContain('17000')
    expect(codes).toEqual([])
  })
})
