import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import FirewallSectionNav from '../FirewallSectionNav.vue'

let wrapper: VueWrapper

async function open(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)', component: { template: '<div />' } }],
  })
  await router.push(path)
  wrapper = mount(FirewallSectionNav, { global: { plugins: [router] } })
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
    await open('/firewall/settings/schedules')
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
          ['Log files', '/firewall/log-files'],
        ],
      },
      {
        heading: 'Diagnostics',
        items: [
          ['Aliases', '/firewall/diagnostics/aliases'],
          ['States', '/firewall/diagnostics/states'],
          ['Sessions', '/firewall/diagnostics/sessions'],
          ['Statistics', null],
        ],
      },
    ])
  })

  it('marks the pages not built yet as unavailable', async () => {
    await open('/firewall/settings/schedules')
    const disabled = wrapper.findAll('.v-list-item[aria-disabled="true"]')
    expect(disabled).toHaveLength(1)
  })

  it('marks Settings as the current page on each of its tabs', async () => {
    await open('/firewall/settings/advanced')
    const current = wrapper.findAll('[aria-current="page"]')
    expect(current.map((item) => item.text())).toEqual(['Settings'])
  })
})
