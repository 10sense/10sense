import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { expectListedFields, isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import {
  $,
  all,
  button,
  fields,
  labels,
  openDrawer,
  text,
} from '../../../ppp/components/__tests__/drawer'
import { INVALID_HINT, isHeld, saveButton, saveHint, verified } from '@/tests/saveButton'
import { useWirelessStore } from '../../stores/wireless'
import WirelessEditor from '../WirelessEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const list = '/interfaces/wireless/devices'
const choice = (chosen: string, ...values: string[]) =>
  Object.fromEntries(values.map((value) => [value, { value, selected: value === chosen ? 1 : 0 }]))

/** A device as `get_item` answers it. */
const device = (values: Record<string, unknown> = {}, wpa: Record<string, unknown> = {}) => ({
  wireless: {
    if: choice('ath0', 'ath0', 'ath1'),
    cloneif: 'ath0_wlan1',
    descr: 'Office',
    use_common: '1',
    standard: choice('auto', 'auto', '11ng'),
    protmode: choice('off', 'off', 'cts'),
    channel: '6',
    txpower: '',
    mode: choice('hostap', 'bss', 'adhoc', 'hostap'),
    ssid: 'office',
    hidessid: '0',
    apbridge: '0',
    wme: '0',
    pureg: '0',
    puren: '0',
    wep: { enable: '0', keys: '' },
    auth_server_addr: '',
    auth_server_port: '',
    auth_server_shared_secret: '',
    ...values,
    wpa: {
      enable: '1',
      passphrase: 'secret-psk',
      identity: '',
      wpa_mode: choice('2', '1', '2'),
      wpa_key_mgmt: choice('WPA-PSK', 'WPA-PSK', 'WPA-EAP'),
      wpa_eap_method: choice('PEAP', 'PEAP', 'TLS'),
      wpa_eap_p2_auth: choice('MD5', 'MD5'),
      auth_algs: choice('1', '1', '2'),
      wpa_pairwise: choice('CCMP', 'CCMP'),
      wpa_group_rekey: '',
      wpa_gmk_rekey: '',
      wpa_strict_rekey: '0',
      ieee8021x: '0',
      ...wpa,
    },
  },
})
const row = (uuid: string, cloneif: string, common: boolean, parent = 'ath0') => ({
  uuid,
  cloneif,
  if: parent,
  use_common: common ? '1' : '0',
})

let pinia: Pinia
const { input, type, choose, closeList } = fields('device-wireless')

async function open(answer: object, rows: object[], id?: string) {
  vi.mocked(getJson).mockResolvedValue(answer)
  vi.mocked(postSearch).mockResolvedValue({ rows })
  await useWirelessStore().list.load()
  return openDrawer(WirelessEditor, pinia, list, id)
}
const pick = async (name: string, label: string) => {
  await choose(name, label)
  await closeList()
}
const click = async (element: HTMLElement | undefined | null) => {
  element!.click()
  await flushPromises()
}
/** Saves once the firewall's live check of the changes has answered. */
async function save() {
  await verified()
  expect(isHeld()).toBe(false)
  await click(button('Save'))
}
const panel = (id: string) => $(`#device-wireless-tabs-tab-${id}`)
const shown = () => labels().map((label) => label!.replace('*(required)', ''))

beforeEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
  pinia = createPinia()
  setActivePinia(pinia)
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'ok' })
})

describe('WirelessEditor', () => {
  it('fixes the parent of an existing device, named by the firewall', async () => {
    await open(device(), [row('a', 'ath0_wlan1', true)], 'a')
    expect(input('if')!.readOnly).toBe(true)
    expect(input('if')!.value).toBe('ath0')
    expect($('.route-drawer')!.textContent).toContain('ath0_wlan1')
  })

  it("shows the fields of the device's mode", async () => {
    await open(device(), [row('a', 'ath0_wlan1', true)], 'a')
    expect(shown()).toEqual(
      expect.arrayContaining(['Passphrase', 'WPA mode', '802.11 authentication'])
    )
    expect(shown()).not.toContain('EAP method')
    expect(shown()).toEqual(
      expect.arrayContaining(['Hide SSID', 'Group key renewal', 'Enable WEP'])
    )

    await click(input('wpa\\.ieee8021x'))
    expect(shown()).toEqual(expect.arrayContaining(['Server address', 'Shared secret']))

    await pick('mode', 'bss')
    expect(shown()).not.toContain('WPA mode')
    expect(shown()).not.toContain('Server address')
    expect(shown()).not.toContain('Hide SSID')

    await pick('wpa\\.wpa_key_mgmt', 'WPA-EAP')
    expect(shown()).toEqual(expect.arrayContaining(['EAP method', 'Identity', 'Password']))

    await pick('mode', 'adhoc')
    expect(shown()).not.toContain('Enable WPA')
    expect(shown()).not.toContain('Password')
  })

  it('has the advanced fields of each card in a panel, and WEP in its own, closed at first', async () => {
    await open(device(), [row('a', 'ath0_wlan1', true)], 'a')
    const panels = all('.v-expansion-panel')
    expect(panels.map((el) => text(toggle(el)))).toEqual(['Advanced', 'Advanced', 'WEP'])
    expect(panels.map(isOpen)).toEqual([false, false, false])
    // The access point's own, on the WPA card.
    expect(input('wpa\\.auth_algs')!.closest('.v-expansion-panel')).toBeNull()
  })

  it.each([
    ['an access point with WPA', device({ wep: { enable: '1', keys: '' } }), 10],
    [
      'a client without WPA',
      device(
        { mode: choice('bss', 'bss', 'hostap'), wep: { enable: '1', keys: '' } },
        { enable: '0' }
      ),
      6,
    ],
  ])('opens the panel of a field to correct, of %s', async (_, answer, count) => {
    await open(answer, [row('a', 'ath0_wlan1', true)], 'a')
    await expectListedFields(useWirelessStore().editor, 'device-wireless', count)
  })

  it('shows the common settings of the device that holds them', async () => {
    await open(device(), [row('a', 'ath0_wlan1', true)], 'a')
    expect(panel('common')!.textContent).toContain('These settings apply to every device on ath0.')
    expect(input('channel')!.value).toBe('6')
    expect(input('use_common')).toBeNull()
  })

  it('names the device that holds them instead, with a link', async () => {
    const other = device({ use_common: '0', cloneif: 'ath0_wlan2' })
    await open(other, [row('a', 'ath0_wlan1', true), row('b', 'ath0_wlan2', false)], 'b')
    expect(panel('common')!.textContent).toContain(
      'ath0_wlan1 sets the radio for every device on ath0'
    )
    expect(panel('common')!.querySelector('a')!.getAttribute('href')).toBe(`${list}/edit/a`)
    expect(input('channel')).toBeNull()
    expect(input('use_common')).toBeNull()
  })

  it('says why the firewall refuses a save when two other devices hold them', async () => {
    const other = device({ use_common: '0', cloneif: 'ath0_wlan3' })
    await open(
      other,
      [row('a', 'ath0_wlan1', true), row('b', 'ath0_wlan2', true), row('c', 'ath0_wlan3', false)],
      'c'
    )
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'wireless.use_common': 'Exactly one device.' },
    })
    await type('ssid', 'other')
    await vi.waitFor(
      () => expect(panel('common')!.textContent).toContain('Exactly one device.'),
      2000
    )
    // Save goes to it, although it is not at a field.
    saveButton().click()
    await vi.waitFor(() => expect(document.activeElement?.getAttribute('role')).toBe('group'), 4000)
    expect(document.activeElement?.textContent).toContain('Exactly one device.')
    expect(panel('common')!.classList).toContain('v-window-item--active')
  })

  it('says so too when the list does not have the other device that holds them', async () => {
    await open(device(), [row('a', 'ath0_wlan1', true)], 'a')
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'wireless.use_common': 'Exactly one device.' },
    })
    await type('ssid', 'other')
    await vi.waitFor(
      () => expect(panel('common')!.textContent).toContain('Exactly one device.'),
      2000
    )
    expect(input('use_common')).toBeNull()
  })

  it('has a new device hold them on a parent where no other does', async () => {
    const blank = device({
      if: choice('', 'ath0', 'ath1'),
      cloneif: '',
      descr: '',
      use_common: '0',
    })
    await open(blank, [row('a', 'ath0_wlan1', true)])
    expect(panel('common')!.textContent).toContain('Choose an adapter first.')
    await pick('if', 'ath1')
    expect(input('use_common')!.checked).toBe(true)
    expect(input('channel')).not.toBeNull()
    await pick('if', 'ath0')
    expect(panel('common')!.textContent).toContain('ath0_wlan1 sets the radio')
    await save()
    expect(postJson).toHaveBeenCalledWith('/interfaces/wireless_settings/add_item', {
      wireless: expect.objectContaining({ if: 'ath0', use_common: '0' }),
    })
  })

  it('says that there is no adapter', async () => {
    await open(device({ if: [] }), [])
    expect($('.route-drawer')!.textContent).toContain('The firewall found no wireless adapter.')
  })

  it('marks the tab of a field the firewall refuses, and opens the panel it is in', async () => {
    await open(device(), [row('a', 'ath0_wlan1', true)], 'a')
    vi.mocked(postJson).mockImplementation(async (path) =>
      path.includes('set_item')
        ? {
            result: 'failed',
            validations: { 'wireless.wpa.wpa_group_rekey': 'Invalid integer value.' },
          }
        : { result: 'ok' }
    )
    await type('ssid', 'other')
    await save()
    const [network, common] = all('[role=tab]').map(text)
    expect(network).toContain('(has fields to correct)')
    expect(common).not.toContain('(has fields to correct)')
    expect(panel('network')!.textContent).toContain('Invalid integer value.')
    expect(isOpen(panelOf(input('wpa\\.wpa_group_rekey')!))).toBe(true)
  })

  it('clones the saved device with the common settings and opens the clone', async () => {
    const { path } = await open(device(), [row('a', 'ath0_wlan1', true)], 'a')
    vi.mocked(postJson).mockResolvedValue({ result: 'saved', uuid: 'b' })
    await click(button('Clone device'))
    expect($('.v-dialog h2')!.textContent).toContain('Clone ath0_wlan1')
    const [description, move] = all('.v-dialog input') as HTMLInputElement[]
    expect(description!.value).toBe('Office (copy)')
    expect(move!.checked).toBe(true)
    $<HTMLFormElement>('.v-dialog form')!.requestSubmit()
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith('/interfaces/wireless_settings/set', {
      wireless: { clone: { a: { use_common: '0' }, b: { use_common: '1' } } },
    })
    expect(path()).toBe(`${list}/edit/b`)
  })

  it("offers no move of common settings the device doesn't hold", async () => {
    const other = device({ use_common: '0' })
    await open(other, [row('a', 'ath0_wlan1', true), row('b', 'ath0_wlan2', false)], 'b')
    await click(button('Clone device'))
    expect(all('.v-dialog input')).toHaveLength(1)
  })

  it('does not clone a device with unsaved changes', async () => {
    await open(device(), [row('a', 'ath0_wlan1', true)], 'a')
    expect(button('Clone device')!.disabled).toBe(false)
    await type('ssid', 'other')
    expect(button('Clone device')!.disabled).toBe(true)
  })

  it('warns before the device its siblings take the common settings from is removed', async () => {
    const warning = 'let the clone set the radio before you remove it.'
    const { wrapper } = await open(device(), [row('a', 'ath0_wlan1', true)], 'a')
    expect($('.danger-zone')!.textContent).not.toContain(warning)
    wrapper.unmount()
    await open(device(), [row('a', 'ath0_wlan1', true), row('b', 'ath0_wlan2', false)], 'a')
    expect($('.danger-zone')!.textContent).toContain(warning)
  })

  describe('an adapter that is gone', () => {
    const lost = () => device({ if: choice('', 'ath1') })
    const rows = [row('a', 'ath0_wlan1', true), row('b', 'ath0_wlan2', false)]

    it('is named from the list, and the settings of its devices still show', async () => {
      await open(lost(), rows, 'a')
      expect(input('if')!.value).toBe('ath0')
      expect($('.route-drawer')!.textContent).toContain("did not find this device's adapter")
      expect(panel('common')!.textContent).toContain(
        'These settings apply to every device on ath0.'
      )
      expect(input('channel')!.value).toBe('6')
      expect(button('Clone device')!.disabled).toBe(true)
    })

    it('is not changed by a save', async () => {
      await open(lost(), rows, 'a')
      await type('ssid', 'other')
      await save()
      const bodies = vi
        .mocked(postJson)
        .mock.calls.filter(([path]) => path.includes('validate') || path.includes('set_item'))
        .map(([, body]) => (body as { wireless: object }).wireless)
      expect(bodies.length).toBeGreaterThan(1)
      expect(bodies.at(-1)).toMatchObject({ ssid: 'other' })
      for (const body of bodies) expect(body).not.toHaveProperty('if')
    })
  })

  it('does not save WPA without a passphrase of 8 to 63 characters', async () => {
    await open(device(), [row('a', 'ath0_wlan1', true)], 'a')
    await type('wpa\\.passphrase', 'short')
    expect(panel('network')!.textContent).toContain('Enter 8 to 63 characters.')
    // Disabled once the firewall has answered: until then Save says that it verifies.
    await verified()
    expect(saveHint()).toBe(INVALID_HINT)
    await type('wpa\\.passphrase', '')
    expect(panel('network')!.textContent).toContain('Enter a value.')
    await verified()
    expect(saveHint()).toBe(INVALID_HINT)
    await type('wpa\\.passphrase', 'long enough')
    await save()
    expect(postJson).toHaveBeenCalledWith(
      '/interfaces/wireless_settings/set_item/{uuid}',
      {
        wireless: expect.objectContaining({
          wpa: expect.objectContaining({ passphrase: 'long enough' }),
        }),
      },
      { uuid: 'a' }
    )
  })
})
