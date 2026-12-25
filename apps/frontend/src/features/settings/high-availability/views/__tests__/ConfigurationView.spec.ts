import { chooseValue, chosenValue, optionLabels } from '@/tests/select'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import fixture from '@/tests/fixtures/settings/core-hasync-get.json'
import { verified } from '@/tests/saveButton'
import ConfigurationView from '../ConfigurationView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

beforeEach(() => {
  vi.mocked(getJson).mockReset().mockResolvedValue(fixture)
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === '/core/hasync/set' ? { result: 'saved' } : { status: 'ok' }
    )
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/settings/high-availability/configuration')
  const wrapper = mount(ConfigurationView, {
    attachTo: document.body,
    global: {
      plugins: [createPinia(), router],
      stubs: { transition: false },
    },
  })
  await flushPromises()
  return wrapper
}
type View = Awaited<ReturnType<typeof mountView>>

/** The card with this heading. */
function card(wrapper: View, title: string) {
  const found = wrapper
    .findAll('fieldset.section-card')
    .find((fieldset) => fieldset.get(':scope > h2').text() === title)
  if (!found) throw new Error(`no card "${title}"`)
  return found
}

/** A label's own text, without the required mark. */
const labelText = (el: Element) =>
  [...el.childNodes]
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent)
    .join('')
    .trim()

/** The control that a `<label>` with this text belongs to. */
function control(wrapper: View, label: string) {
  const found = wrapper.findAll('label').find((el) => labelText(el.element) === label)
  if (!found) throw new Error(`no label "${label}"`)
  return wrapper.get<HTMLInputElement>(`[id="${found.attributes('for')}"]`)
}

/** Texts of the elements that describe a control. */
const descriptions = (wrapper: View, el: { attributes(name: string): string | undefined }) =>
  (el.attributes('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => wrapper.get(`[id="${id}"]`).text())

/** Opens the closed group of services. */
const openServices = (wrapper: View) => wrapper.get('#hasync-syncitems-toggle').trigger('click')

const saveButtons = (wrapper: View) => wrapper.findAll('button').filter((b) => b.text() === 'Save')

/** Submits the form once the firewall has checked the last edit. */
async function save(wrapper: View) {
  await verified()
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}
/** The check passes; only the save is refused. */
const refuseSaves = (validations: Record<string, string>) =>
  vi
    .mocked(postJson)
    .mockImplementation(async (path) =>
      path === '/core/hasync/set' ? { result: 'failed', validations } : { result: 'ok' }
    )
const sent = () => {
  const call = vi.mocked(postJson).mock.calls.find(([path]) => path === '/core/hasync/set')
  return (call?.[1] as { hasync: Record<string, string> } | undefined)?.hasync
}

const stateFields = [
  'Synchronize all states via',
  'Synchronize peer IP',
  'Disable preempt',
  'Disconnect dialup interfaces',
  'Defer pfsync',
]
const configFields = [
  'Synchronize config to',
  'Remote system username',
  'Remote system password',
  'Verify peer',
]

describe('High availability / Configuration', () => {
  it('shows the two cards with their fields in order', async () => {
    const wrapper = await mountView()
    const labels = (title: string) =>
      card(wrapper, title)
        .findAll('label')
        .map((el) => el.text())
    expect(labels('State synchronization')).toEqual(stateFields)
    const configCard = 'Configuration synchronization (XMLRPC Sync)'
    expect(labels(configCard)).toEqual(configFields)
    expect(card(wrapper, configCard).get('#hasync-syncitems legend').text()).toBe(
      'Services to synchronize'
    )
    expect(wrapper.findAll('fieldset.section-card')).toHaveLength(2)
  })

  it('has one Save button', async () => {
    const wrapper = await mountView()
    expect(saveButtons(wrapper)).toHaveLength(1)
    // Loaded, there is nothing to save yet.
    expect(saveButtons(wrapper)[0]?.attributes('aria-disabled')).toBe('true')
    await control(wrapper, 'Remote system username').setValue('sync')
    await verified()
    expect(saveButtons(wrapper)[0]?.attributes('aria-disabled')).toBeUndefined()
    expect(saveButtons(wrapper)[0]?.attributes('disabled')).toBeUndefined()
  })

  it.each([...stateFields, ...configFields])('labels and describes "%s"', async (label) => {
    const wrapper = await mountView()
    const found = control(wrapper, label)
    expect(found.element.tagName).toBe('INPUT')
    expect(descriptions(wrapper, found)).toEqual([expect.stringMatching(/\w+/)])
  })

  it('offers the services as a described group of checkboxes, closed at first', async () => {
    const wrapper = await mountView()
    expect(wrapper.get('#hasync-syncitems-toggle').text()).toBe('Nothing selected')
    await openServices(wrapper)
    const group = wrapper.get('#hasync-syncitems')
    expect(group.get('legend').text()).toBe('Services to synchronize')
    expect(descriptions(wrapper, group)).toEqual([
      'Select the services that should be sent to the other host.',
    ])
    expect(group.findAll('input[type="checkbox"]')).toHaveLength(33)
  })

  it('offers "Disabled" and the interfaces', async () => {
    const wrapper = await mountView()
    const select = control(wrapper, 'Synchronize all states via')
    expect(optionLabels(select.element)).toEqual(['Disabled', 'LAN', 'WAN'])
    expect(chosenValue(select.element)).toBe('')
  })

  it('hints at the default peer', async () => {
    const wrapper = await mountView()
    expect(control(wrapper, 'Synchronize peer IP').attributes('placeholder')).toBe('224.0.0.240')
  })

  it('hides the password, and does not fill in the stored one', async () => {
    vi.mocked(getJson).mockResolvedValue({ hasync: { ...fixture.hasync, password: 'hunter2' } })
    const wrapper = await mountView()
    const password = control(wrapper, 'Remote system password')
    expect(password.attributes()).toMatchObject({
      type: 'password',
      autocomplete: 'new-password',
      placeholder: 'Leave empty to keep the current password',
    })
    expect(password.element.value).toBe('')
    await control(wrapper, 'Remote system username').setValue('sync')
    await save(wrapper)
    expect(sent()).toMatchObject({ username: 'sync' })
    expect(sent()).not.toHaveProperty('password')
  })

  it('saves what was entered in every field', async () => {
    const wrapper = await mountView()
    await chooseValue(control(wrapper, 'Synchronize all states via').element, 'lan')
    await control(wrapper, 'Synchronize peer IP').setValue('10.0.0.2')
    await control(wrapper, 'Disable preempt').setValue(true)
    await control(wrapper, 'Disconnect dialup interfaces').setValue(true)
    await control(wrapper, 'Defer pfsync').setValue(true)
    await control(wrapper, 'Synchronize config to').setValue('10.0.0.3')
    await control(wrapper, 'Remote system username').setValue('sync')
    await control(wrapper, 'Remote system password').setValue('secret')
    await control(wrapper, 'Verify peer').setValue(true)
    await openServices(wrapper)
    await control(wrapper, 'Unbound DNS').setValue(true)
    await control(wrapper, 'Virtual IPs').setValue(true)
    await save(wrapper)
    expect(sent()).toEqual({
      pfsyncinterface: 'lan',
      pfsyncpeerip: '10.0.0.2',
      disablepreempt: '1',
      disconnectppps: '1',
      pfsyncdefer: '1',
      synchronizetoip: '10.0.0.3',
      username: 'sync',
      password: 'secret',
      verifypeer: '1',
      syncitems: 'dnsresolver,virtualip',
    })
  })

  it('ties the messages of a rejected save to their fields and sums them up', async () => {
    refuseSaves({
      'hasync.syncitems': 'Specify valid list of applications to sync.',
      'hasync.pfsyncpeerip': 'Please specify a valid network segment or IP address.',
    })
    const wrapper = await mountView()
    await control(wrapper, 'Synchronize peer IP').setValue('nonsense')
    await save(wrapper)

    const peer = control(wrapper, 'Synchronize peer IP')
    expect(peer.attributes('aria-invalid')).toBe('true')
    expect(descriptions(wrapper, peer)).toContain(
      'Please specify a valid network segment or IP address.'
    )
    const services = wrapper.get('#hasync-syncitems')
    expect(descriptions(wrapper, services)).toContain('Specify valid list of applications to sync.')

    const links = wrapper.findAll('[role="alert"] a')
    expect(links.map((link) => link.text())).toEqual([
      'Synchronize peer IP',
      'Services to synchronize',
    ])
    await links[0]?.trigger('click')
    expect(document.activeElement).toBe(peer.element)
    await links[1]?.trigger('click')
    expect(document.activeElement).toBe(wrapper.get('#hasync-syncitems-toggle').element)
  })

  it.each([
    ['pfsyncinterface', 'Synchronize all states via'],
    ['disablepreempt', 'Disable preempt'],
    ['disconnectppps', 'Disconnect dialup interfaces'],
    ['pfsyncdefer', 'Defer pfsync'],
    ['synchronizetoip', 'Synchronize config to'],
    ['username', 'Remote system username'],
    ['password', 'Remote system password'],
    ['verifypeer', 'Verify peer'],
  ])('shows a message about %s on its control', async (field, label) => {
    refuseSaves({ [`hasync.${field}`]: 'Not like that.' })
    const wrapper = await mountView()
    await control(wrapper, 'Synchronize peer IP').setValue('10.0.0.2')
    await save(wrapper)
    const found = control(wrapper, label)
    expect(found.attributes('aria-invalid')).toBe('true')
    expect(descriptions(wrapper, found)).toContain('Not like that.')
    // The error summary finds it by this id.
    expect(found.attributes('id')).toBe(`hasync-${field}`)
  })
})
