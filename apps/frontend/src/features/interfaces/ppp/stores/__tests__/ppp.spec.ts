import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { usePppStore, wireForm } from '../ppp'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

const ports = {
  serial: [{ value: '/dev/cuaU0', label: '/dev/cuaU0 (Modem)' }],
  interface: [
    { value: 'em0', label: 'em0 (00:00:5e:00:53:00)' },
    { value: 'em1', label: 'em1 (00:00:5e:00:53:01)' },
  ],
}
const pptp = {
  if: 'pptp2',
  type: 'pptp',
  ports: ['em0', 'em1'],
  username: 'vpn',
  password_set: '1',
  descr: 'VPN',
  localip: ['10.0.0.1', '10.0.1.1'],
  subnet: ['24', '24'],
  gateway: ['10.0.0.2', '10.0.1.2'],
  remotenet: ['32', '32'],
  mtu: ['', '1400'],
  ondemand: '1',
  vjcomp: '0',
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => (path === '/tensense/ppps/ports' ? ports : { ppp: pptp }))
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved', id: 'pppoe0' })
})

describe('point-to-point links', () => {
  it('lists the links the plugin gives', async () => {
    const row = {
      id: 'pppoe0',
      type: 'pppoe',
      links: 'WAN',
      description: 'DSL',
      assigned: 'wan',
    }
    vi.mocked(getJson).mockResolvedValue({ rows: [row] })
    const { list } = usePppStore()
    await list.load()
    expect(getJson).toHaveBeenCalledWith('/tensense/ppps/search')
    expect(list.rows).toEqual([row])
  })

  it('starts a new link as PPPoE, with the ports the firewall offers', async () => {
    const store = usePppStore()
    await store.editor.open()
    expect(getJson).toHaveBeenCalledTimes(1)
    expect(store.ports).toEqual(ports)
    expect(store.editor.detail?.form).toMatchObject({
      type: 'pppoe',
      ports: [],
      mtu: [],
      ondemand: false,
      password: '',
    })
  })

  it('reads a link: its options as check boxes, a value of each link per port', async () => {
    const { editor } = usePppStore()
    await editor.open('pptp2')
    expect(getJson).toHaveBeenCalledWith('/tensense/ppps/get/{id}', { id: 'pptp2' })
    expect(editor.detail?.form).toMatchObject({
      type: 'pptp',
      ports: ['em0', 'em1'],
      localip: ['10.0.0.1', '10.0.1.1'],
      mtu: ['', '1400'],
      ondemand: true,
      vjcomp: false,
      // Never read: an empty one keeps it.
      password: '',
    })
  })

  it('saves a new link with add, and a stored one by its device', async () => {
    const { editor } = usePppStore()
    await editor.open()
    await editor.save({ ...editor.detail!.form, ports: ['em1'], username: 'u', password: 'p' })
    expect(postJson).toHaveBeenCalledWith('/tensense/ppps/add', {
      ppp: expect.objectContaining({ type: 'pppoe', ports: ['em1'], username: 'u' }),
    })

    await editor.open('pptp2')
    await editor.save(editor.detail!.form)
    expect(postJson).toHaveBeenCalledWith(
      '/tensense/ppps/set/{id}',
      { ppp: expect.objectContaining({ type: 'pptp' }) },
      { id: 'pptp2' }
    )
  })

  it('removes a link, or says why the firewall keeps it', async () => {
    const { removal } = usePppStore()
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    vi.mocked(getJson).mockResolvedValue({ rows: [] })
    expect(await removal.run('pptp2')).toBe(true)
    expect(postJson).toHaveBeenCalledWith('/tensense/ppps/del/{id}', {}, { id: 'pptp2' })

    vi.mocked(postJson).mockResolvedValue({ result: 'failed', messages: ['It is in use.'] })
    expect(await removal.run('pppoe0')).toBe(false)
  })
})

describe('wireForm', () => {
  const form = {
    type: 'pppoe',
    ports: ['em0', 'em1'],
    descr: '',
    username: 'u',
    password: '',
    provider: 'isp',
    hostuniq: '',
    phone: '*99#',
    apn: 'internet',
    localip: ['10.0.0.1'],
    mtu: ['1492', '1480', 'left over'],
    ondemand: true,
    tcpmssfix: false,
  }

  it("sends only the type's fields, a check box as 0/1", () => {
    const body = wireForm(form)
    expect(body).toMatchObject({ type: 'pppoe', provider: 'isp', ondemand: '1', tcpmssfix: '0' })
    expect(body).not.toHaveProperty('phone')
    expect(body).not.toHaveProperty('apn')
  })

  it('sends a value of each link for each port, in their order', () => {
    const body = wireForm(form)
    expect(body.localip).toEqual(['10.0.0.1', ''])
    expect(body.mtu).toEqual(['1492', '1480'])
  })

  it("sends no addresses for a modem's link", () => {
    const body = wireForm({ ...form, type: 'ppp', ports: ['/dev/cuaU0'] })
    expect(body).not.toHaveProperty('localip')
    expect(body).toMatchObject({ phone: '*99#', apn: 'internet', mtu: ['1492'] })
  })
})
