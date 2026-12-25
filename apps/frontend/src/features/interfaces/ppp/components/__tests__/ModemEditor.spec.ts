import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { interfacesPaths } from '../../../paths'
import { expectListedFields, isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { isHeld, verified } from '@/tests/saveButton'
import { useModemStore } from '../../stores/modem'
import ModemEditor from '../ModemEditor.vue'
import { $, all, button, fields, labels, list, openDrawer, sections, text } from './drawer'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

const ports = [{ value: '/dev/cuaU0', label: '/dev/cuaU0 (Modem)' }]
const modem = {
  port: '/dev/cuaU0',
  username: 'mobile',
  password_set: '1',
  phone: '*99#',
  apn: 'internet',
  mtu: '1500',
}
const plan = { name: 'Internet', apn: 'internet.telekom', username: 'telekom', password: 'tm' }
const providers = {
  countries: [
    {
      code: 'DE',
      providers: [
        {
          name: 'Telekom',
          plans: [
            { ...plan, cdma: false },
            { name: 'Open', apn: 'open.telekom', username: '', password: '', cdma: false },
          ],
        },
      ],
    },
  ],
}
const providersPath = '/tensense/ppps/service_providers'

let pinia: Pinia
const { input, choices, choose, closeList } = fields('modem')
const open = (id?: string) => openDrawer(ModemEditor, pinia, interfacesPaths.pointToPointModem, id)

/** Fills the form in from a plan, through the popover of the Connection card. */
async function fillIn(...[country, provider, plan]: [string, string, string]) {
  button('Fill in from a provider')!.click()
  await vi.waitFor(() => expect(getJson).toHaveBeenCalledWith(providersPath))
  await vi.waitFor(() => expect(input('provider-country')).not.toBeNull())
  await choose('provider-country', country)
  await choose('provider-list', provider)
  await choose('provider-plan', plan)
  button('Fill in')!.click()
  await flushPromises()
}

beforeEach(() => {
  document.body.innerHTML = ''
  pinia = createPinia()
  setActivePinia(pinia)
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (path === '/tensense/ppps/search') return { rows: [] }
      if (path === providersPath) return providers
      if (path === '/tensense/ppps/get_modem') return { ports }
      return { modem, ports }
    })
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved', id: 'ppp0' })
})

describe('ModemEditor', () => {
  it('adds a modem: its serial device, what it dials, no type and no addresses', async () => {
    await open()
    expect(text($('.route-drawer h2'))).toBe('Add modem')
    expect(sections()).toEqual(['Connection', 'Link parameters', 'Advanced'])
    expect(labels()).toEqual(expect.arrayContaining(['Phone number*(required)', 'Username']))
    expect(labels()).not.toContain('Link type')
    expect(labels()).not.toContain('Local IP')
    expect(await choices('port')).toEqual(['/dev/cuaU0 (Modem)'])
    await closeList()
  })

  it("fills in a modem's form from the provider's plan", async () => {
    await open()
    // The providers load only when asked for.
    expect(getJson).not.toHaveBeenCalledWith(providersPath)
    await fillIn('Germany', 'Telekom', 'Internet')
    // Closed: its fields go.
    await vi.waitFor(() => expect(input('provider-country')).toBeNull())
    expect(input('phone')!.value).toBe('*99#')
    expect(input('apn')!.value).toBe('internet.telekom')
    expect(input('username')!.value).toBe('telekom')
  })

  it('leaves the form as it is when the plan is not filled in', async () => {
    await open('ppp3')
    button('Fill in from a provider')!.click()
    await vi.waitFor(() => expect(input('provider-country')).not.toBeNull())
    await choose('provider-country', 'Germany')
    await choose('provider-list', 'Telekom')
    await choose('provider-plan', 'Internet')
    // The popover's own Cancel, not the drawer's.
    all('[aria-labelledby="modem-provider-template-title"] button')
      .find((b) => text(b) === 'Cancel')!
      .click()
    await vi.waitFor(() => expect(input('provider-country')).toBeNull())
    expect(input('apn')!.value).toBe('internet')
    expect(input('username')!.value).toBe('mobile')
  })

  it('opens a modem with its port and its parameters', async () => {
    await open('ppp3')
    expect(getJson).toHaveBeenCalledWith('/tensense/ppps/get_modem/{id}', { id: 'ppp3' })
    expect(text(input('port')!.closest('.v-field'))).toContain('/dev/cuaU0 (Modem)')
    const panel = panelOf(input('mtu')!)
    expect(isOpen(panel)).toBe(false)
    // The MTU, which a new modem has none of.
    expect(text(toggle(panel))).toBe('Link parameters1 customized')
    toggle(panel).click()
    await flushPromises()
    expect(isOpen(panel)).toBe(true)
    expect(text(toggle(panel))).toBe('Link parameters')
    expect(input('mtu')!.value).toBe('1500')
  })

  it('opens a card for each of its fields that has to be corrected', async () => {
    await open('ppp3')
    await expectListedFields(useModemStore().editor, 'modem', 16)
  })

  it('removes its password when the plan has none', async () => {
    const { path } = await open('ppp3')
    await fillIn('Germany', 'Telekom', 'Open')
    expect(input('password_clear')!.checked).toBe(true)
    await verified()
    expect(isHeld()).toBe(false)
    button('Save')!.click()
    await vi.waitFor(() => expect(path()).toBe(list))
    const [url, body, params] = vi.mocked(postJson).mock.calls.at(-1)!
    expect(url).toBe('/tensense/ppps/set_modem/{id}')
    expect(params).toEqual({ id: 'ppp3' })
    expect(body).toMatchObject({
      modem: {
        port: '/dev/cuaU0',
        password: '',
        password_clear: '1',
        apn: 'open.telekom',
        mtu: '1500',
      },
    })
    expect(JSON.stringify(body)).not.toContain('password_set')
  })
})
