import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { inShell } from '@/tests/reconfigureShell'
import SpdView from '../SpdView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/vpn/ipsec-databases/spd')
  const wrapper = mount(inShell(SpdView), {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset()
})

describe('SpdView', () => {
  it('lists each policy with its direction and tunnel, opening it in a drawer', async () => {
    vi.mocked(getJson).mockResolvedValue({
      rows: [
        {
          id: 'p1',
          src: '10.11.11.0/24',
          dst: '10.20.0.0/24',
          dir: 'out',
          proto: 'esp',
          'src-dst': ['203.0.113.2', '198.51.100.1'],
          reqid: '2',
          phase1desc: 'office',
        },
      ],
    })
    const wrapper = await mountView()
    const row = wrapper.find('tbody tr')
    expect(row.text()).toContain('10.11.11.0/24')
    expect(row.text()).toContain('Out')
    expect(row.text()).toContain('203.0.113.2 → 198.51.100.1')
    expect(row.text()).toContain('office')
    expect(row.find('a').attributes('href')).toBe('/vpn/ipsec-databases/spd/edit/p1')
  })

  it('says when the kernel has no policies', async () => {
    vi.mocked(getJson).mockResolvedValue({ rows: [] })
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('No security policies.')
  })
})
