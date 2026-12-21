import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { interfacesPaths } from '../../../paths'
import ModemDetail from '../ModemDetail.vue'
import { $, button, fields, labels, list, openDrawer, sections, text } from './drawer'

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
const open = (id?: string) => openDrawer(ModemDetail, pinia, interfacesPaths.pointToPointModem, id)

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

describe('ModemDetail', () => {
  it('adds a modem: its serial device, what it dials, no type and no addresses', async () => {
    await open()
    expect(text($('.detail-drawer h2'))).toBe('Add modem')
    expect(sections()).toEqual(['Service provider', 'Connection'])
    expect(labels()).toEqual(expect.arrayContaining(['Phone number*(required)', 'Username']))
    expect(labels()).not.toContain('Link type')
    expect(labels()).not.toContain('Local IP')
    expect(await choices('port')).toEqual(['/dev/cuaU0 (Modem)'])
    await closeList()
  })

  it("fills in a modem's form from the provider's plan", async () => {
    await open()
    await vi.waitFor(() => expect(getJson).toHaveBeenCalledWith(providersPath))
    await choose('country', 'Germany')
    await choose('provider_list', 'Telekom')
    await choose('plan', 'Internet')
    expect(input('phone')!.value).toBe('*99#')
    expect(input('apn')!.value).toBe('internet.telekom')
    expect(input('username')!.value).toBe('telekom')
  })

  it('opens a modem with its port and its parameters', async () => {
    await open('ppp3')
    expect(getJson).toHaveBeenCalledWith('/tensense/ppps/get_modem/{id}', { id: 'ppp3' })
    expect(text(input('port')!.closest('.v-field'))).toContain('/dev/cuaU0 (Modem)')
    $<HTMLInputElement>('#modem-advanced')!.click()
    await vi.waitFor(() => expect(input('mtu')).not.toBeNull())
    expect(sections()).toContain('Link parameters')
    expect(input('mtu')!.value).toBe('1500')
  })

  it('removes its password when the plan has none', async () => {
    const { path } = await open('ppp3')
    await vi.waitFor(() => expect(getJson).toHaveBeenCalledWith(providersPath))
    await choose('country', 'Germany')
    await choose('provider_list', 'Telekom')
    await choose('plan', 'Open')
    expect(input('password_clear')!.checked).toBe(true)
    await vi.waitFor(() => expect(button('Save')!.disabled).toBe(false))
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
