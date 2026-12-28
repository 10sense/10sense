import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { hasUnsavedChanges } from '@/tests/unsavedChanges'
import { getJson, postJson } from '@/lib/api'
import { expectListedFields, isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { INVALID_HINT, isHeld, saveButton, saveHint, verified } from '@/tests/saveButton'
import { useLinkStore } from '../../stores/link'
import { usePppListStore } from '../../stores/ppps'
import LinkEditor from '../LinkEditor.vue'
import { $, all, button, fields, labels, list, openDrawer, sections, text } from './drawer'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

const ports = [
  { value: 'em0', label: 'LAN' },
  { value: 'em1', label: 'em1' },
]
const dsl = {
  type: 'pppoe',
  ports: ['em1'],
  username: 'dsl',
  password_set: '1',
  provider: '',
  descr: 'DSL',
  localip: [''],
  subnet: [''],
  gateway: [''],
  remotenet: [''],
  mtu: ['1492'],
}

let pinia: Pinia
const { input, type, choices, choose, closeList } = fields('ppp')
const open = (id?: string) => openDrawer(LinkEditor, pinia, list, id)

/** Chooses a port of the link, or unchooses it. */
async function tick(label: string) {
  await choose('ports', label)
  await closeList()
}

beforeEach(() => {
  document.body.innerHTML = ''
  pinia = createPinia()
  setActivePinia(pinia)
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (path === '/tensense/ppps/search') return { rows: [] }
      if (path === '/tensense/ppps/get') return { ports }
      return { ppp: dsl, ports }
    })
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved', id: 'pppoe1' })
})

describe('LinkEditor', () => {
  it("adds a PPPoE link: its network ports and its service name, no modem's fields", async () => {
    await open()
    expect(text(document.querySelector('.route-drawer h2'))).toBe('Add link')
    expect(sections()).toEqual(['Connection', 'Advanced'])
    // A PPPoE link needs its credentials: their labels say so.
    expect(labels()).toEqual(
      expect.arrayContaining(['Username*(required)', 'Password*(required)', 'Service name'])
    )
    expect(labels()).not.toContain('Phone number')
    expect(await choices('type')).toEqual(['PPPoE', 'PPTP', 'L2TP'])
    await closeList()
    expect(await choices('ports')).toEqual(['LAN', 'em1'])
    expect(getJson).not.toHaveBeenCalledWith('/tensense/ppps/service_providers')
  })

  it('shows the addresses of each port chosen on its tab, named as the port', async () => {
    await open()
    await tick('LAN')
    await tick('em1')
    expect(sections()).toEqual([
      'Connection',
      'Links',
      'Link parameters',
      'Link parameters',
      'Advanced',
    ])
    expect(all('[role=tab]').map(text)).toEqual(['LAN', 'em1'])
    expect(labels()).toEqual(expect.arrayContaining(['Local IP', 'Remote IP']))
    expect(input('localip-1')!.closest('[role=tabpanel]')!.getAttribute('aria-labelledby')).toBe(
      all('[role=tab]')[1]!.id
    )
  })

  it("shows a port's message on its empty address once the user has been at it", async () => {
    const message = 'A valid gateway IP address must be specified.'
    vi.mocked(postJson).mockImplementation(async (path, body) => {
      if (!String(path).includes('validate')) return { result: 'saved' }
      const { gateway } = (body as { ppp: Record<string, string | string[]> }).ppp
      return [gateway ?? ''].flat().join('') === ''
        ? { result: 'failed', validations: { 'ppp.gateway.0': message } }
        : { result: 'ok' }
    })
    await open()
    await choose('type', 'PPTP')
    await tick('em1')
    // Its remote address is the server: no prefix length beside it.
    expect(input('remotenet-0')).toBeNull()
    await vi.waitFor(() => expect(saveHint()).toBe(INVALID_HINT))
    const field = () => text(input('gateway-0')!.closest('.field'))
    expect(field()).toContain('(required)')
    expect(field()).not.toContain(message)
    // Its tab is not marked yet either.
    expect(text(all('[role=tab]')[0])).not.toContain('to correct')

    await type('gateway-0', '10.0.0.1')
    input('gateway-0')!.dispatchEvent(new FocusEvent('blur'))
    await verified()
    expect(isHeld()).toBe(false)
    $<HTMLButtonElement>('[aria-label="Remove 10.0.0.1"]')!.click()
    await vi.waitFor(() => expect(field()).toContain(message))
    expect(text(all('[role=tab]')[0])).toContain('to correct')
  })

  it("shows a port's message after an attempt to save, on its tab, which opens", async () => {
    const message = 'A valid gateway IP address must be specified.'
    vi.mocked(postJson).mockImplementation(async (path) =>
      String(path).includes('validate')
        ? { result: 'failed', validations: { 'ppp.gateway.1': message } }
        : { result: 'saved' }
    )
    await open()
    await choose('type', 'PPTP')
    await tick('LAN')
    await tick('em1')
    await vi.waitFor(() => expect(saveHint()).toBe(INVALID_HINT))
    const field = () => text(input('gateway-1')!.closest('.field'))
    expect(field()).not.toContain(message)

    saveButton().click()
    // The other tab is drawn first, which takes over a second on a busy machine.
    await vi.waitFor(() => expect(document.activeElement).toBe(input('gateway-1')), {
      timeout: 4000,
    })
    expect(field()).toContain(message)
    expect(all('[role=tab]').map((tab) => tab.getAttribute('aria-selected'))).toEqual([
      'false',
      'true',
    ])
    const saves = vi.mocked(postJson).mock.calls.filter(([path]) => path === '/tensense/ppps/add')
    expect(saves).toEqual([])
  })

  it("shows the message of a stored link's port at once, of one just added not yet", async () => {
    const message = 'A valid gateway IP address must be specified.'
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'ppp.gateway.0': message, 'ppp.gateway.1': message },
    })
    await open('pppoe1')
    const field = (i: number) => text(input(`gateway-${i}`)!.closest('.field'))
    await vi.waitFor(() => expect(field(0)).toContain(message))
    // The ports stay in the order of the list: the stored em1 is now the second.
    await tick('LAN')
    await verified()
    expect(field(1)).toContain(message)
    expect(field(0)).not.toContain(message)
  })

  it("shows a port's message on its own tab only", async () => {
    const message = 'A valid local IP address must be specified.'
    vi.mocked(postJson).mockImplementation(async (path) =>
      String(path).includes('validate')
        ? { result: 'failed', validations: { 'ppp.localip.1': message } }
        : { result: 'saved' }
    )
    await open()
    await choose('type', 'PPTP')
    await tick('LAN')
    await tick('em1')
    await type('localip-0', '10.0.0.1')
    input('localip-0')!.dispatchEvent(new FocusEvent('blur'))
    await type('localip-1', '10.0.1.1')
    input('localip-1')!.dispatchEvent(new FocusEvent('blur'))
    await vi.waitFor(() => expect(text(input('localip-1')!.closest('.field'))).toContain(message))
    expect(text(input('localip-0')!.closest('.field'))).not.toContain(message)
    const [lan, em1] = all('[role=tab]')
    expect(text(lan)).not.toContain('to correct')
    expect(text(em1)).toContain('to correct')
  })

  it('keeps Save disabled while an address field holds text that is no address', async () => {
    await open('pppoe1')
    // Another edit, or Save would have nothing to save.
    await type('username', 'other')
    await verified()
    expect(isHeld()).toBe(false)
    await type('localip-0', 'nonsense')
    input('localip-0')!.dispatchEvent(new FocusEvent('blur'))
    await vi.waitFor(() => expect(saveHint()).toBe(INVALID_HINT))
    expect(text(all('[role=tab]')[0])).toContain('to correct')
    await type('localip-0', '')
    await verified()
    expect(isHeld()).toBe(false)
    expect(text(all('[role=tab]')[0])).not.toContain('to correct')
  })

  it('has unsaved edits while an address field holds text that is no address', async () => {
    const { wrapper } = await open('pppoe1')
    const dirty = () => hasUnsavedChanges(wrapper)
    expect(dirty()).toBe(false)
    await type('localip-0', 'nonsense')
    expect(dirty()).toBe(true)
    await type('localip-0', '')
    expect(dirty()).toBe(false)
  })

  it('keeps the values of a port when another is removed', async () => {
    await open()
    await tick('LAN')
    await tick('em1')
    await type('localip-1', '10.0.1.1')
    input('localip-1')!.dispatchEvent(new FocusEvent('blur'))
    await tick('LAN')
    expect(text($('#ppp-localip-0-tokens'))).toContain('10.0.1.1')
    expect(input('localip-1')).toBeNull()
  })

  it('sends the link and goes back to the list', async () => {
    const { path } = await open()
    await tick('em1')
    await type('username', 'user')
    await type('password', 'secret')
    await verified()
    expect(isHeld()).toBe(false)
    button('Save')!.click()
    await vi.waitFor(() => expect(path()).toBe(list))
    const [url, body] = vi.mocked(postJson).mock.calls.at(-1)!
    expect(url).toBe('/tensense/ppps/add')
    expect(body).toMatchObject({
      ppp: { type: 'pppoe', ports: ['em1'], username: 'user', password: 'secret' },
    })
  })

  it('starts a port just chosen with a host route each way, and keeps the stored ones', async () => {
    await open()
    await tick('em1')
    expect(input('subnet-0')!.closest('.field')!.textContent).toContain('/32')
    expect(input('remotenet-0')!.closest('.field')!.textContent).toContain('/32')
    document.body.innerHTML = ''
    await open('pppoe1')
    // Stored without one: mpd's /0, as it is.
    expect(input('remotenet-0')!.closest('.field')!.textContent).not.toContain('/32')
  })

  it('keeps the type of a link that an interface is on, and does not remove it', async () => {
    usePppListStore().list.rows = [
      { id: 'pppoe0', type: 'pppoe', links: 'em1', description: 'DSL', assigned: 'wan' },
    ]
    await open('pppoe0')
    expect(getJson).toHaveBeenCalledWith('/tensense/ppps/get/{id}', { id: 'pppoe0' })
    expect(input('type')!.readOnly).toBe(true)
    expect(input('type')!.value).toBe('PPPoE')
    expect(input('password')!.placeholder).toBe('Unchanged')
    expect(button('Remove link')!.disabled).toBe(true)
  })

  it("has each port's parameters and the options of mpd in panels, closed at first", async () => {
    await open('pppoe1')
    const panels = all('.v-expansion-panel')
    expect(panels.map(isOpen)).toEqual([false, false])
    const parameters = panelOf(input('mtu-0')!)
    // The MTU, which a port just chosen has none of.
    expect(text(toggle(parameters))).toBe('Link parameters1 customized')
    expect(text(toggle(panelOf(input('ondemand')!)))).toBe('Advanced')
    for (const field of ['bandwidth', 'mru', 'mrru']) {
      expect(panelOf(input(`${field}-0`)!)).toBe(parameters)
    }
  })

  it('opens the card for each of the options that has to be corrected', async () => {
    await open('pppoe1')
    await expectListedFields(useLinkStore().editor, 'ppp', 7)
  })

  it.each(['bandwidth', 'mtu', 'mru', 'mrru'])(
    "opens the panel of the port whose %s has to be corrected, not another port's",
    async (field) => {
      vi.mocked(getJson).mockImplementation(async (path) =>
        path === '/tensense/ppps/get'
          ? { ports }
          : { ppp: { ...dsl, ports: ['em0', 'em1'], [field]: ['1500', '1'] }, ports }
      )
      vi.mocked(postJson).mockResolvedValue({
        result: 'failed',
        validations: { [`ppp.${field}.1`]: 'Not that.' },
      })
      await open('pppoe1')
      const panel = (i: number) => panelOf(input(`${field}-${i}`)!)
      await vi.waitFor(() => expect(isOpen(panel(1))).toBe(true))
      expect(toggle(panel(1)).getAttribute('aria-disabled')).toBe('true')
      expect(text(panel(1))).toContain('Not that.')
      expect(isOpen(panel(0))).toBe(false)
    }
  )

  it('opens the options when a tunnel dialled on demand lacks its idle timeout', async () => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/tensense/ppps/get'
        ? { ports }
        : { ppp: { ...dsl, type: 'pptp', ondemand: '1', idletimeout: '' }, ports }
    )
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'ppp.idletimeout': 'This field is required.' },
    })
    await open('pppoe1')
    await vi.waitFor(() => expect(saveHint()).toBe(INVALID_HINT))
    await vi.waitFor(() => expect(isOpen(panelOf(input('idletimeout')!))).toBe(true))
  })
})
