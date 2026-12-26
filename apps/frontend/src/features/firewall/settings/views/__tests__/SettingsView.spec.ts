import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { readModel, writeModel, type ModelValues } from '@/lib/model/wire'
import { chooseValue } from '@/tests/select'
import { isHeld, saveButton, saveHint } from '@/tests/saveButton'
import { FirewallSettingsSchema } from '@shared/zod/firewall/settings.dto'
import { settingsTabs, tabFields, type SettingsTab } from '../../fields'
import { sampleSettings } from '../../sample'
import { settingsValidator } from '../../validation'
import SettingsView from '../SettingsView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)
beforeEach(() => {
  document.body.innerHTML = ''
})

async function open(tab: SettingsTab) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  const wrapper = mount(SettingsView, {
    props: { tab },
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return wrapper
}
const field = (key: string) =>
  document.getElementById(`firewall-settings-${key}`) as HTMLInputElement | null
async function toggle(key: string) {
  field(key)!.click()
  await flushPromises()
}

describe('the fields', () => {
  const { settings } = FirewallSettingsSchema.parse(sampleSettings()).filter

  it("are all of the firewall's but the Source NAT mode, and written back as read", () => {
    const paths = Object.entries(settings).flatMap(([group, fields]) =>
      Object.keys(fields as object).map((name) => `${group}.${name}`)
    )
    const keys = settingsTabs.flatMap((tab) => tabFields(tab).map(({ key }) => key))
    expect(keys).toHaveLength(40)
    expect([...keys, 'nat.snat_mode'].sort()).toEqual(paths.sort())

    const fields = tabFields('filter')
    const { filter } = writeModel(readModel(settings, fields).values, fields)
    expect(filter).toMatchObject({ disabled: '0', disable_reply_to: '1', syncookies: 'adaptive' })
  })
})

describe('SettingsView', () => {
  it.each([
    ['filter', 6, 28],
    ['nat', 2, 3],
    ['logging', 1, 6],
    ['aliases', 1, 3],
  ] as const)('shows the %s tab in %i cards, as samples', async (tab, cards, fields) => {
    const wrapper = await open(tab)
    expect(wrapper.findAll('fieldset.section-card')).toHaveLength(cards)
    expect(tabFields(tab)).toHaveLength(fields)
    for (const { key } of tabFields(tab)) expect(field(key), key).not.toBeNull()
    expect(wrapper.text()).toContain('Sample data.')
    expect(isHeld()).toBe(true)
    expect(saveHint()).toBe('Sample data cannot be saved.')
    saveButton().click()
    await wrapper.get('form').trigger('submit')
    expect(getJson).not.toHaveBeenCalled()
    expect(postJson).not.toHaveBeenCalled()
  })

  it('says what is on, where OPNsense says what is disabled', async () => {
    await open('filter')
    expect(field('filter.disabled')!.checked).toBe(true)
    expect(field('filter.no_antilockout')!.checked).toBe(true)
    expect(field('filter.disable_reply_to')!.checked).toBe(false)
  })

  it('warns while packet filtering is off', async () => {
    const wrapper = await open('filter')
    expect(wrapper.text()).not.toContain('the firewall only routes: no rule')
    await toggle('filter.disabled')
    expect(wrapper.text()).toContain('the firewall only routes: no rule')
  })

  it('shows dependent fields only while they apply', async () => {
    await open('filter')
    await toggle('filter.lb_use_sticky')
    expect(field('filter.source_tracking_timeout')).toBeNull()
    await toggle('filter.scrub_enabled')
    expect(field('filter.scrub_no_df')).toBeNull()
    expect(field('filter.scrub_random_id')).toBeNull()
    await chooseValue(field('filter.syncookies'), 'always')
    expect(field('filter.syncookies_adaptive_start')).toBeNull()
    expect(field('filter.syncookies_adaptive_end')).toBeNull()
  })

  it('shows the settings of another tab when it changes', async () => {
    const wrapper = await open('filter')
    await wrapper.setProps({ tab: 'nat' })
    await flushPromises()
    expect(field('filter.disabled')).toBeNull()
    expect(field('nat.reflection_dnat')!.checked).toBe(true)
    expect(wrapper.get('a[href="/firewall/nat/source-nat"]').text()).toBe('Open Source NAT')
  })
})

describe('the checks', () => {
  const failing = (values: ModelValues) =>
    Object.keys(settingsValidator(tabFields('filter')).check({ ...base, ...values }))
  const base: ModelValues = {
    'filter.lb_use_sticky': true,
    'filter.source_tracking_timeout': '',
    'filter.adaptive_start': '',
    'filter.adaptive_end': '',
    'filter.syncookies': 'adaptive',
    'filter.syncookies_adaptive_start': '60',
    'filter.syncookies_adaptive_end': '30',
  }
  const start = 'filter.syncookies_adaptive_start'
  const end = 'filter.syncookies_adaptive_end'

  it.each<[string, ModelValues, string[]]>([
    ['nothing is wrong', {}, []],
    ['only one adaptive timeout', { 'filter.adaptive_start': '10' }, ['filter.adaptive_end']],
    [
      'the timeouts end before they start',
      { 'filter.adaptive_start': '10', 'filter.adaptive_end': '5' },
      ['filter.adaptive_end'],
    ],
    ['syncookies turn on below where they turn off', { [start]: '20' }, [start]],
    ['more than 100 %', { [start]: '120' }, [start]],
    ['no percentage while adaptive', { [end]: '' }, [end]],
    ['one that does not apply', { 'filter.syncookies': 'always', [end]: '' }, []],
    [
      'a hidden timeout',
      { 'filter.lb_use_sticky': false, 'filter.source_tracking_timeout': '-1' },
      [],
    ],
  ])('%s', (_, values, fields) => {
    expect(failing(values)).toEqual(fields)
  })
})
