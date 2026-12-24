import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { useShellStore } from '@/features/app/stores/shellStore'
import { version } from '../../../../../../../../os-10sense/package.json'
import { useGeneralSettingsStore } from '../../stores/general'
import AppearanceView from '../AppearanceView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

enableAutoUnmount(afterEach)

const SET = '/tensense/settings/set'

beforeEach(() => {
  vi.mocked(getJson)
    .mockReset()
    .mockResolvedValue({
      settings: {
        general: {
          appearance: {
            language: {
              en_US: { value: 'English', selected: 1 },
              de_DE: { value: 'German', selected: 0 },
            },
            // The plugin still serves the legacy GUI's theme.
            theme: { opnsense: { value: 'opnsense', selected: 1 } },
          },
        },
      },
    })
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) => (path === SET ? { result: 'saved' } : { status: 'ok' }))
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/settings/general/appearance')
  const wrapper = mount(AppearanceView, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

describe('AppearanceView', () => {
  it('switches the theme of this browser, without a save', async () => {
    const shell = useShellStore()
    shell.dark = false
    const wrapper = await mountView()
    const [light, dark] = wrapper.findAll('#general-theme button')
    const pressed = () => [light, dark].map((button) => button!.attributes('aria-pressed'))
    expect(pressed()).toEqual(['true', 'false'])

    await dark!.trigger('click')
    expect(shell.dark).toBe(true)
    expect(pressed()).toEqual(['false', 'true'])
    await light!.trigger('click')
    expect(shell.dark).toBe(false)
    // The top bar's menu changes it too.
    shell.dark = true
    await flushPromises()
    expect(pressed()).toEqual(['false', 'true'])
    expect(vi.mocked(postJson).mock.calls.filter(([path]) => path === SET)).toEqual([])
  })

  it('tints the shell from a row of dots, without a save', async () => {
    const shell = useShellStore()
    const wrapper = await mountView()
    const group = wrapper.get('[role="radiogroup"]')
    expect(wrapper.get(`#${group.attributes('aria-labelledby')}`).text()).toBe('Background')
    const dots = group.findAll<HTMLInputElement>('input[type="radio"]')
    expect(dots.map((dot) => dot.attributes('aria-label'))).toEqual([
      'Blue',
      'Rust',
      'Violet',
      'Gold',
      'Green',
      'Pink',
      'No colour',
    ])
    expect(group.findAll('.d-flex.w-100')).toHaveLength(1)
    const checked = () => dots.map((dot) => dot.element.checked).indexOf(true)
    expect(checked()).toBe(6)
    await dots[2]!.setValue(true)
    await flushPromises()
    expect(shell.tint).toBe('violet')
    expect(checked()).toBe(2)
    // The X takes it away.
    await dots[6]!.setValue(true)
    await flushPromises()
    expect(shell.tint).toBeNull()
    expect(checked()).toBe(6)
    expect(vi.mocked(postJson).mock.calls.filter(([path]) => path === SET)).toEqual([])
  })

  it('shows the version, and links to the plugin and to GitHub', async () => {
    const wrapper = await mountView()
    expect(wrapper.text()).toContain(`Version: ${version}`)
    expect(wrapper.find('a[href="/settings/updates/plugins/edit/os-10sense"]').text()).toBe(
      'Plugin details'
    )
    const github = wrapper.get('a[href="https://github.com/10sense/10sense"]')
    expect(github.attributes('target')).toBe('_blank')
    expect(github.attributes('aria-label')).toContain('GitHub')
  })

  it("saves the language, and leaves the legacy GUI's theme alone", async () => {
    await mountView()
    const tab = useGeneralSettingsStore().appearance
    expect(tab.form).toEqual({ language: 'en_US' })
    tab.form!.language = 'de_DE'
    expect(await tab.save()).toBe(true)
    expect(vi.mocked(postJson).mock.calls.find(([path]) => path === SET)?.[1]).toEqual({
      settings: { general: { appearance: { language: 'de_DE' } } },
    })
  })
})
