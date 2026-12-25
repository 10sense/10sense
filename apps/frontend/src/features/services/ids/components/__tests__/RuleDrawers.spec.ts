import type { Component } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { VAutocomplete, VNavigationDrawer } from 'vuetify/components'
import { getJson, postJson } from '@/lib/api'
import { servicesPaths } from '../../../paths'
import AlertDetail from '../AlertDetail.vue'
import RuleDetail from '../RuleDetail.vue'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  toSearchParams: vi.fn(() => ({})),
}))
enableAutoUnmount(afterEach)

/** The rule as the firewall holds it. */
let stored: { enabled: string; action: string }
/** The firewall's answer to a save. */
let result: string

beforeEach(() => {
  document.body.innerHTML = ''
  stored = { enabled: '1', action: 'alert' }
  result = 'saved'
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path: string) => {
      if (path.startsWith('/ids/settings/get_rule_info')) {
        return {
          sid: 2001219,
          msg: 'ET SCAN SSH',
          enabled: stored.enabled,
          action: {
            alert: { value: 'Alert', selected: stored.action === 'alert' ? 1 : 0 },
            drop: { value: 'Drop', selected: stored.action === 'drop' ? 1 : 0 },
          },
        }
      }
      if (path.startsWith('/ids/service/get_alert_info')) {
        return {
          filepos: 12,
          timestamp: '2026-12-11T09:14:02.123456+0100',
          alert: 'ET SCAN SSH',
          alert_sid: 2001219,
          alert_action: 'allowed',
        }
      }
      return []
    })
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path: string, body: unknown) => {
      if (path === '/ids/settings/set_rule/{sid}') {
        if (result === 'saved') stored = body as typeof stored
        return { result }
      }
      return []
    })
})

async function open(drawer: Component, id: string, list: string, prefix: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(`${list}/edit/${id}`)
  const wrapper = mount(drawer, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return {
    persistent: () => !!wrapper.findComponent(VNavigationDrawer).props('persistent'),
    enable: (value: boolean) => wrapper.get(`#${prefix}-enabled`).setValue(value),
    choose: (value: string) => wrapper.findComponent(VAutocomplete).setValue(value),
    async save() {
      await wrapper.get('form').trigger('submit')
      await flushPromises()
    },
  }
}

const drawers = [
  {
    name: 'rule',
    show: () => open(RuleDetail, '2001219', servicesPaths.idsRules, 'ids-rule'),
  },
  {
    name: 'alert',
    show: () => open(AlertDetail, '12', servicesPaths.idsAlerts, 'ids-alert-rule'),
  },
]

it.each(drawers)(
  'the $name drawer stays open on a click beside it while the rule is changed but not saved',
  async ({ show }) => {
    const drawer = await show()
    expect(drawer.persistent()).toBe(false)
    await drawer.enable(false)
    expect(drawer.persistent()).toBe(true)
    await drawer.enable(true)
    expect(drawer.persistent()).toBe(false)
    await drawer.choose('drop')
    expect(drawer.persistent()).toBe(true)
    await drawer.choose('alert')
    expect(drawer.persistent()).toBe(false)
  }
)

it.each(drawers)('the $name drawer has no unsaved edits after a save', async ({ show }) => {
  const drawer = await show()
  await drawer.enable(false)
  await drawer.choose('drop')
  expect(drawer.persistent()).toBe(true)
  await drawer.save()
  expect(stored).toEqual({ enabled: '0', action: 'drop' })
  expect(drawer.persistent()).toBe(false)
})

it.each(drawers)('the $name drawer keeps the edits when a save is refused', async ({ show }) => {
  result = 'failed'
  const drawer = await show()
  await drawer.enable(false)
  await drawer.save()
  expect(postJson).toHaveBeenCalledWith(
    '/ids/settings/set_rule/{sid}',
    { action: 'alert', enabled: '0' },
    { sid: '2001219' }
  )
  expect(drawer.persistent()).toBe(true)
})
