import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getFile, getJson, postJson } from '@/lib/api'
import { usePppStore } from '../../stores/ppp'
import PppDetail from '../PppDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), getFile: vi.fn() }))
enableAutoUnmount(afterEach)

const list = '/interfaces/point-to-point'
const ports = {
  serial: [{ value: '/dev/cuaU0', label: '/dev/cuaU0 (Modem)' }],
  interface: [
    { value: 'em0', label: 'LAN' },
    { value: 'em1', label: 'em1' },
  ],
}
const dsl = {
  if: 'pppoe0',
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
const modem = {
  if: 'ppp3',
  type: 'ppp',
  ports: ['/dev/cuaU0'],
  username: 'mobile',
  password_set: '1',
  phone: '*99#',
  apn: 'internet',
  localip: [''],
  gateway: [''],
  mtu: ['1500'],
}
const providers = `<serviceproviders>
  <country code="de"><provider><name>Telekom</name><gsm>
    <apn value="internet.telekom"><usage type="internet"/><name>Internet</name>
      <username>telekom</username><password>tm</password></apn>
    <apn value="open.telekom"><usage type="internet"/><name>Open</name></apn>
  </gsm></provider></country>
</serviceproviders>`

let pinia: Pinia

beforeEach(() => {
  document.body.innerHTML = ''
  pinia = createPinia()
  setActivePinia(pinia)
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (path === '/tensense/ppps/ports') return ports
      if (path === '/tensense/ppps/search') return { rows: [] }
      return { ppp: dsl }
    })
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved', id: 'pppoe1' })
  vi.mocked(getFile)
    .mockReset()
    .mockResolvedValue({ blob: new Blob([providers]), contentType: '', disposition: '' })
})

async function openDrawer(id?: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(id ? `${list}/edit/${id}` : `${list}/create`)
  mount(PppDetail, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return { path: () => router.currentRoute.value.path }
}

const $ = <E extends Element = HTMLElement>(selector: string) =>
  document.body.querySelector<E>(selector)
const all = (selector: string) => [...document.body.querySelectorAll<HTMLElement>(selector)]
const text = (el: Element | null | undefined) => el?.textContent?.trim()
const input = (name: string) => $<HTMLInputElement>(`#ppp-${name}`)
const sections = () => all('.form-card > h3').map(text)
const labels = () =>
  all('.detail-drawer input:not([type=hidden])').map((control) =>
    text((control as HTMLInputElement).labels?.[0])
  )
const button = (name: string) =>
  all('button').find((b): b is HTMLButtonElement => text(b) === name) as
    | HTMLButtonElement
    | undefined
async function type(name: string, value: string) {
  const control = input(name)!
  control.value = value
  control.dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}
async function choose(name: string, label: string) {
  input(name)!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
  await flushPromises()
  all('[role=option]')
    .find((option) => text(option)?.startsWith(label))!
    .click()
  await flushPromises()
}
/** Chooses a network port of the link, or unchooses it: an option of the ports' list. */
async function tick(label: string) {
  await choose('ports', label)
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  await flushPromises()
}
/** The network ports offered: the options of the ports' list. */
async function portChoices() {
  input('ports')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
  await flushPromises()
  return all('[role=option]').map(text)
}

describe('PppDetail', () => {
  it("adds a PPPoE link: its network ports and its service name, no modem's fields", async () => {
    await openDrawer()
    expect(text($('.detail-drawer h2'))).toBe('Add link')
    expect(sections()).toEqual(['Connection'])
    // A PPPoE link needs its credentials: their labels say so.
    expect(labels()).toEqual(
      expect.arrayContaining(['Username*(required)', 'Password*(required)', 'Service name'])
    )
    expect(labels()).not.toContain('Phone number')
    expect(await portChoices()).toEqual(['LAN', 'em1'])
    expect(getFile).not.toHaveBeenCalled()
  })

  it('shows the addresses of each port chosen on its tab, named as the port', async () => {
    await openDrawer()
    await tick('LAN')
    await tick('em1')
    expect(sections()).toEqual(['Connection', 'Links'])
    expect(all('[role=tab]').map(text)).toEqual(['LAN', 'em1'])
    expect(labels()).toEqual(expect.arrayContaining(['Local IP', 'Remote IP']))
    expect(input('localip-1')!.closest('[role=tabpanel]')!.getAttribute('aria-labelledby')).toBe(
      all('[role=tab]')[1]!.id
    )
  })

  it('keeps the values of a port when another is removed', async () => {
    await openDrawer()
    await tick('LAN')
    await tick('em1')
    await type('localip-1', '10.0.1.1')
    await tick('LAN')
    expect(input('localip-0')!.value).toBe('10.0.1.1')
    expect(input('localip-1')).toBeNull()
  })

  it("fills in a modem's form from the provider's plan", async () => {
    await openDrawer()
    await choose('type', 'PPP (modem)')
    expect(sections()).toEqual(['Service provider', 'Connection'])
    expect(await portChoices()).toEqual(['/dev/cuaU0 (Modem)'])
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    await vi.waitFor(() => expect(getFile).toHaveBeenCalledTimes(1))
    await choose('country', 'Germany')
    await choose('provider_list', 'Telekom')
    await choose('plan', 'Internet')
    expect(input('phone')!.value).toBe('*99#')
    expect(input('apn')!.value).toBe('internet.telekom')
    expect(input('username')!.value).toBe('telekom')
  })

  it("opens a modem's link with its ports and their values", async () => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/tensense/ppps/ports' ? ports : { ppp: modem }
    )
    await openDrawer('ppp3')
    expect(text(input('ports')!.closest('.v-field'))).toContain('/dev/cuaU0 (Modem)')
    $<HTMLInputElement>('#ppp-advanced')!.click()
    await flushPromises()
    expect(input('mtu-0')!.value).toBe('1500')
  })

  it("removes a modem's password when the plan has none", async () => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/tensense/ppps/ports' ? ports : { ppp: modem }
    )
    await openDrawer('ppp3')
    await vi.waitFor(() => expect(getFile).toHaveBeenCalledTimes(1))
    await choose('country', 'Germany')
    await choose('provider_list', 'Telekom')
    await choose('plan', 'Open')
    expect(input('password_clear')!.checked).toBe(true)
    await vi.waitFor(() => expect(button('Save')!.disabled).toBe(false))
    button('Save')!.click()
    await flushPromises()
    const [url, body] = vi.mocked(postJson).mock.calls.at(-1)!
    expect(url).toBe('/tensense/ppps/set/{id}')
    expect(body).toMatchObject({ ppp: { password: '', password_clear: '1', apn: 'open.telekom' } })
    expect(JSON.stringify(body)).not.toContain('password_set')
  })

  it('sends the link and goes back to the list', async () => {
    const { path } = await openDrawer()
    await tick('em1')
    await type('username', 'user')
    await type('password', 'secret')
    await vi.waitFor(() => expect(button('Save')!.disabled).toBe(false))
    button('Save')!.click()
    await flushPromises()
    await vi.waitFor(() => expect(path()).toBe(list))
    const [url, body] = vi.mocked(postJson).mock.calls.at(-1)!
    expect(url).toBe('/tensense/ppps/add')
    expect(body).toMatchObject({
      ppp: { type: 'pppoe', ports: ['em1'], username: 'user', password: 'secret' },
    })
  })

  it('keeps the type of a link that an interface is on, and does not remove it', async () => {
    usePppStore().list.rows = [
      { id: 'pppoe0', type: 'pppoe', links: 'em1', description: 'DSL', assigned: 'wan' },
    ]
    await openDrawer('pppoe0')
    expect(input('type')!.readOnly).toBe(true)
    expect(input('type')!.value).toBe('PPPoE')
    expect(input('password')!.placeholder).toBe('Unchanged')
    expect(button('Remove link')!.disabled).toBe(true)
  })
})
