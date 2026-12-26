import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { servicesPaths } from '../../../paths'
import { useNtpdStatusStore } from '../../stores/status'
import PeerDetail from '../PeerDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))
enableAutoUnmount(afterEach)

const peer = {
  status: '*',
  server: '162.159.200.1',
  refid: '10.55.8.4',
  stratum: '3',
  type: 'u',
  when: '41',
  poll: '64',
  reach: '377',
  delay: '8.914',
  offset: '0.412',
  jitter: '0.201',
}
const meta = {
  key: {},
  symbols: {
    status: { '*': { descr: 'The current system peer', status: 'Active Peer' } },
    connection_type: { u: 'Unicast' },
  },
}

beforeEach(() => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => (path === '/ntpd/service/meta' ? meta : { rows: [peer] }))
})

async function openDrawer(id: string, loaded = true) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(`${servicesPaths.networkTimeStatus}/edit/${id}`)
  if (loaded) await useNtpdStatusStore().report.load()
  mount(PeerDetail, { props: { id }, attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
}

const drawer = () => document.body.querySelector('.route-drawer')?.textContent ?? ''

describe('PeerDetail', () => {
  it('shows the peer, its status and what the status means', async () => {
    await openDrawer(peer.server)
    expect(drawer()).toContain('162.159.200.1')
    expect(drawer()).toContain('Active Peer')
    expect(drawer()).toContain('The current system peer')
  })

  it('lists the figures of its last poll, with the connection type spelled out', async () => {
    await openDrawer(peer.server)
    const text = drawer()
    for (const value of ['10.55.8.4', 'u: Unicast', '377', '8.914', '0.412', '0.201']) {
      expect(text).toContain(value)
    }
  })

  it.each([
    ['10.55.8.4', ['162.159.200.1', '10.55.8.4']],
    ['.GPS.', ['162.159.200.1']],
  ])('marks the reference id %s as an address only if it is one', async (refid, addresses) => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/ntpd/service/meta' ? meta : { rows: [{ ...peer, refid }] }
    )
    await openDrawer(peer.server)
    expect(drawer()).toContain(refid)
    const codes = [...document.querySelectorAll('.route-drawer code')]
    expect(codes.map((code) => code.textContent)).toEqual(addresses)
  })

  it('shows nothing of a peer that is not among the peers', async () => {
    await openDrawer('203.0.113.9')
    expect(drawer()).not.toContain('Active Peer')
  })
})
