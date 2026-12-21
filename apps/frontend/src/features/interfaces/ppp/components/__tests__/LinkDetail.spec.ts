import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { usePppStore } from '../../stores/ppp'
import LinkDetail from '../LinkDetail.vue'
import { all, button, fields, labels, list, openDrawer, sections, text } from './drawer'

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
const open = (id?: string) => openDrawer(LinkDetail, pinia, list, id)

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

describe('LinkDetail', () => {
  it("adds a PPPoE link: its network ports and its service name, no modem's fields", async () => {
    await open()
    expect(text(document.querySelector('.detail-drawer h2'))).toBe('Add link')
    expect(sections()).toEqual(['Connection'])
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
    expect(sections()).toEqual(['Connection', 'Links'])
    expect(all('[role=tab]').map(text)).toEqual(['LAN', 'em1'])
    expect(labels()).toEqual(expect.arrayContaining(['Local IP', 'Remote IP']))
    expect(input('localip-1')!.closest('[role=tabpanel]')!.getAttribute('aria-labelledby')).toBe(
      all('[role=tab]')[1]!.id
    )
  })

  it('keeps the values of a port when another is removed', async () => {
    await open()
    await tick('LAN')
    await tick('em1')
    await type('localip-1', '10.0.1.1')
    await tick('LAN')
    expect(input('localip-0')!.value).toBe('10.0.1.1')
    expect(input('localip-1')).toBeNull()
  })

  it('sends the link and goes back to the list', async () => {
    const { path } = await open()
    await tick('em1')
    await type('username', 'user')
    await type('password', 'secret')
    await vi.waitFor(() => expect(button('Save')!.disabled).toBe(false))
    button('Save')!.click()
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
    await open('pppoe0')
    expect(getJson).toHaveBeenCalledWith('/tensense/ppps/get/{id}', { id: 'pppoe0' })
    expect(input('type')!.readOnly).toBe(true)
    expect(input('type')!.value).toBe('PPPoE')
    expect(input('password')!.placeholder).toBe('Unchanged')
    expect(button('Remove link')!.disabled).toBe(true)
  })
})
