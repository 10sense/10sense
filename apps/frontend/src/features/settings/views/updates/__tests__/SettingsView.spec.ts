import { chooseValue, chosenValue, optionLabels } from '@/tests/select'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createBootstrap } from 'bootstrap-vue-next'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import values from '@/tests/fixtures/settings/core-firmware-get.json'
import choices from '@/tests/fixtures/settings/core-firmware-get_options.json'
import rejected from '@/tests/fixtures/settings/core-firmware-set.handmade.json'
import SettingsView from '../SettingsView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

beforeEach(() => {
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === '/core/firmware/get_options' ? choices : { firmware: { ...values.firmware } }
    )
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/settings/updates/settings')
  const wrapper = mount(SettingsView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router, createBootstrap()], stubs: { transition: false } },
  })
  await flushPromises()
  return wrapper
}
type View = Awaited<ReturnType<typeof mountView>>

const select = (wrapper: View, label: string) => {
  const found = wrapper.findAll('label').find((el) => el.text() === label)
  if (!found) throw new Error(`no label "${label}"`)
  return wrapper.get<HTMLInputElement>(`[id="${found.attributes('for')}"]`)
}
const shown = (el: { element: Element }) => optionLabels(el.element)

async function save(wrapper: View) {
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

describe('Updates / Settings', () => {
  it('shows one card with its fields in order', async () => {
    const wrapper = await mountView()
    const cards = wrapper.findAll('fieldset.card')
    expect(cards.map((card) => card.get('legend').text())).toEqual(['Firmware settings'])
    expect(cards[0]?.findAll('label').map((el) => el.text())).toEqual([
      'Mirror',
      'Flavour',
      'Type',
      'Subscription',
      'Always reboot after a successful update',
      'Activate the auxiliary packages repository',
    ])
  })

  it('says that a firmware update must follow a save', async () => {
    const wrapper = await mountView()
    expect(wrapper.get('fieldset.card p').text()).toBe(
      'In order to apply these settings a firmware update must be performed after save, which can include a reboot of the system.'
    )
  })

  it('has one Save button', async () => {
    const wrapper = await mountView()
    const buttons = wrapper.findAll('button').filter((b) => b.text() === 'Save')
    expect(buttons).toHaveLength(1)
    expect(buttons[0]?.attributes('type')).toBe('submit')
    expect(buttons[0]?.attributes('aria-disabled')).not.toBe('true')
  })

  it('offers what the firewall offers, and selects what it holds', async () => {
    const wrapper = await mountView()
    expect(shown(select(wrapper, 'Type'))).toEqual(['Business', 'Community', 'Development'])
    expect(chosenValue(select(wrapper, 'Type').element)).toBe('')
    expect(shown(select(wrapper, 'Flavour'))).toEqual(['(default)'])
    expect(shown(select(wrapper, 'Mirror'))).toHaveLength(20)
    expect(shown(select(wrapper, 'Mirror'))[0]).toBe('(default)')
  })

  it('selects a mirror that the firewall holds but does not offer', async () => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/core/firmware/get_options'
        ? choices
        : { firmware: { ...values.firmware, mirror: 'https://pkg.example.test' } }
    )
    const wrapper = await mountView()
    expect(chosenValue(select(wrapper, 'Mirror').element)).toBe('https://pkg.example.test')
    await save(wrapper)
    expect(vi.mocked(postJson).mock.calls[0]?.[1]).toEqual({
      firmware: {
        mirror: 'https://pkg.example.test',
        flavour: '',
        type: '',
        subscription: '',
        reboot: '0',
        aux: '0',
      },
    })
  })

  it.each([
    ['Mirror', /^Select an alternate firmware mirror\.$/],
    ['Flavour', /^Select an alternate firmware flavour\.$/],
    ['Type', /^Select the release type\.$/],
  ])('describes %s with its help', async (label, help) => {
    const wrapper = await mountView()
    const ids = (select(wrapper, label).attributes('aria-describedby') ?? '').split(' ')
    expect(ids.map((id) => wrapper.get(`[id="${id}"]`).text())).toEqual([
      expect.stringMatching(help),
    ])
  })

  it('saves the chosen values, and only the fields of the card', async () => {
    const wrapper = await mountView()
    await chooseValue(select(wrapper, 'Type').element, 'devel')
    await chooseValue(select(wrapper, 'Mirror').element, 'https://pkg.opnsense.org')
    const key = wrapper.get('#firmware-subscription')
    expect(key.attributes()).toMatchObject({ type: 'password', autocomplete: 'new-password' })
    await key.setValue('new-key')
    await wrapper.get('#firmware-reboot').setValue(true)
    await save(wrapper)
    expect(postJson).toHaveBeenCalledExactlyOnceWith('/core/firmware/set', {
      firmware: {
        mirror: 'https://pkg.opnsense.org',
        flavour: '',
        type: 'devel',
        subscription: 'new-key',
        reboot: '1',
        aux: '0',
      },
    })
  })

  it('shows the sentences of a refusal in the error summary', async () => {
    vi.mocked(postJson).mockResolvedValue(rejected)
    const wrapper = await mountView()
    await save(wrapper)
    await vi.waitFor(() =>
      expect(wrapper.get('.alert-danger').text()).toContain(
        'A valid subscription is required for this firmware mirror'
      )
    )
    expect(wrapper.get('.alert-danger').text()).toContain(
      'Unable to set invalid firmware release type'
    )
    expect(wrapper.findAll('select[aria-invalid="true"]')).toHaveLength(0)
  })

  it('says why the settings could not be loaded', async () => {
    vi.mocked(getJson).mockRejectedValue(new Error('offline'))
    const wrapper = await mountView()
    expect(wrapper.get('[role="alert"]').text()).toContain('Could not load the firmware settings.')
  })
})
