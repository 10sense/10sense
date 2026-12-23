import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import FirewallSectionNav from '../FirewallSectionNav.vue'

/** Legacy rules left, by count endpoint. */
const counts = vi.hoisted(() => ({ rules: 0, outbound: 0 }))
vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  getJson: vi.fn(async (path: string) => ({
    status: 'ok',
    count: path.endsWith('count_rules') ? counts.rules : counts.outbound,
  })),
}))

let wrapper: VueWrapper

beforeEach(() => {
  setActivePinia(createPinia())
  counts.rules = 0
  counts.outbound = 0
})

async function open(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)', component: { template: '<div />' } }],
  })
  await router.push(path)
  wrapper = mount(FirewallSectionNav, { global: { plugins: [router] } })
  await flushPromises()
}

afterEach(() => wrapper.unmount())

/**
 * An item's visible label and link; no link for one that is not built yet,
 * whose title also says so to screen readers (`.d-sr-only`).
 */
const items = (group: Element) =>
  [...group.querySelectorAll('.v-list-item-title')].map((title) => [
    [...title.childNodes]
      .filter((node) => !(node instanceof HTMLElement && node.matches('.d-sr-only')))
      .map((node) => node.textContent)
      .join('')
      .trim(),
    title.closest('.v-list-item')!.getAttribute('href'),
  ])

describe('FirewallSectionNav', () => {
  it("lists upstream's Firewall menu in its order, links the pages built so far", async () => {
    await open('/firewall/settings/filter')
    const groups = wrapper.findAll('.nav-group').map((group) => ({
      heading: group.find('h2').exists() ? group.get('h2').text() : undefined,
      items: items(group.element),
    }))
    expect(groups).toEqual([
      {
        heading: undefined,
        items: [
          ['Aliases', '/firewall/aliases'],
          ['Categories', '/firewall/categories'],
          ['Groups', '/firewall/groups'],
          ['NAT', '/firewall/nat'],
          ['Rules', '/firewall/rules'],
          ['Shaper', '/firewall/shaper'],
          ['Settings', '/firewall/settings'],
          ['Schedules', '/firewall/schedules'],
          ['Log files', '/firewall/log-files'],
        ],
      },
      {
        heading: 'Diagnostics',
        items: [
          ['Aliases', '/firewall/diagnostics/aliases'],
          ['States', '/firewall/diagnostics/states'],
          ['Sessions', '/firewall/diagnostics/sessions'],
          ['Statistics', '/firewall/diagnostics/statistics'],
        ],
      },
    ])
  })

  it('shows the Migration assistant first while legacy rules are left', async () => {
    counts.outbound = 3
    await open('/firewall/migration/outbound')
    expect(items(wrapper.get('.nav-group').element)[0]).toEqual([
      'Migration assistant',
      '/firewall/migration',
    ])
    expect(wrapper.findAll('[aria-current="page"]').map((item) => item.text())).toEqual([
      'Migration assistant',
    ])
  })

  it('has no page left unavailable', async () => {
    await open('/firewall/settings/filter')
    expect(wrapper.findAll('.v-list-item[aria-disabled="true"]')).toHaveLength(0)
  })

  it('marks Settings as the current page on each of its tabs', async () => {
    await open('/firewall/settings/logging')
    const current = wrapper.findAll('[aria-current="page"]')
    expect(current.map((item) => item.text())).toEqual(['Settings'])
  })
})
