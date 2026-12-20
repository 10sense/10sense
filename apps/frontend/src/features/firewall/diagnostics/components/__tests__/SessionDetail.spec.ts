import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { postJson } from '@/lib/api'
import { useSessionsStore } from '../../stores/sessions'
import SessionDetail from '../SessionDetail.vue'

vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  postJson: vi.fn(),
}))
enableAutoUnmount(afterEach)

const SESSION = 'udp~out~10.11.70.103~30558~10.99.99.99~514'

beforeEach(async () => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(postJson)
    .mockReset()
    .mockResolvedValue({
      total: 1,
      rows: [
        {
          proto: 'udp',
          dir: 'out',
          src_addr: '10.11.70.103',
          src_port: '30558',
          dst_addr: '10.99.99.99',
          dst_port: '514',
          gw_addr: '10.11.70.1',
          gw_port: '514',
          state: 'SINGLE:NO_TRAFFIC',
          age: 3725,
          expire: 30,
          pkts: 45885,
          bytes: 2048,
          avg: 1024,
          rule: '80',
          label: 'ea75bdef55a489950fd0ba32a09d7278',
          descr: 'let out anything from firewall host itself',
        },
      ],
    })
  await useSessionsStore().sessions.load({ page: 1, itemsPerPage: 25, sortBy: [] })
})

async function mountDrawer(id = SESSION) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(`/firewall/diagnostics/sessions/edit/${encodeURIComponent(id)}?rule=r1`)
  const wrapper = mount(SessionDetail, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

const drawer = () => document.querySelector('.detail-drawer')!
const facts = () =>
  [...drawer().querySelectorAll('dt')].map((dt) => [
    dt.textContent?.trim(),
    dt.nextElementSibling?.textContent?.trim(),
  ])

describe('SessionDetail', () => {
  it('shows every field of the session, in upstream’s order', async () => {
    await mountDrawer()
    expect(drawer().querySelector('section h2')?.textContent?.trim()).toBe(
      '10.11.70.103:30558 → 10.99.99.99:514'
    )
    expect(facts()).toEqual([
      ['Direction', 'Out'],
      ['Protocol', 'udp'],
      ['Source', '10.11.70.103:30558'],
      ['Gateway', '10.11.70.1:514'],
      ['Destination', '10.99.99.99:514'],
      ['State', 'SINGLE:NO_TRAFFIC'],
      ['Age', expect.stringMatching(/^1h.*2m$/)],
      ['Expires in', '30s'],
      ['Packets', '45,885'],
      ['Bytes', '2 KiB'],
      ['Average', '1 KiB/s'],
      ['Rule', 'let out anything from firewall host itself'],
    ])
  })

  it('has nothing to act on: its state is States’ business', async () => {
    await mountDrawer()
    const labels = [...drawer().querySelectorAll('a, button')].map((b) => b.textContent?.trim())
    expect(labels.filter((label) => label && label !== 'Close')).toEqual([])
    // The list's own load only: no lookup of the state.
    expect(postJson).toHaveBeenCalledTimes(1)
  })

  it('says so when the session is no longer listed', async () => {
    await mountDrawer('tcp~in~10.0.0.9~1~10.0.0.1~443')
    expect(drawer().textContent).toContain(
      'This session is no longer listed: it has ended, or is on another page.'
    )
  })
})
