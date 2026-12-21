import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { useLinkStore, wireLink } from '../link'
import { useModemStore, wireModem } from '../modem'
import { usePppListStore } from '../ppps'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

const ports = [
  { value: 'em0', label: 'LAN' },
  { value: 'em1', label: 'em1' },
]
const serial = [{ value: '/dev/cuaU0', label: '/dev/cuaU0 (Modem)' }]
const pptp = {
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
    .mockImplementation(async (path) => {
      if (path === '/tensense/ppps/get') return { ports }
      if (path === '/tensense/ppps/get/{id}') return { ppp: pptp, ports }
      if (path === '/tensense/ppps/get_modem') return { ports: serial }
      return {
        modem: { port: '/dev/cuaU0', phone: '*99#', mtu: '1500', password_set: '0' },
        ports: serial,
      }
    })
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
    const { list } = usePppListStore()
    await list.load()
    expect(getJson).toHaveBeenCalledWith('/tensense/ppps/search')
    expect(list.rows).toEqual([row])
  })

  it('starts a new link as PPPoE, with the ports the firewall offers', async () => {
    const { editor: linkEditor } = useLinkStore()
    await linkEditor.open()
    expect(getJson).toHaveBeenCalledExactlyOnceWith('/tensense/ppps/get')
    expect(linkEditor.detail?.options).toEqual({ ports })
    expect(linkEditor.detail?.form).toMatchObject({
      type: 'pppoe',
      ports: [],
      mtu: [],
      ondemand: false,
      password: '',
    })
  })

  it('reads a link: its options as check boxes, a value of each link per port', async () => {
    const { editor: linkEditor } = useLinkStore()
    await linkEditor.open('pptp2')
    expect(getJson).toHaveBeenCalledWith('/tensense/ppps/get/{id}', { id: 'pptp2' })
    expect(linkEditor.detail?.form).toMatchObject({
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
    const { editor } = useLinkStore()
    await editor.open()
    await editor.save({ ...editor.detail!.form, ports: ['em1'], username: 'u', password: 'p' })
    expect(postJson).toHaveBeenCalledWith('/tensense/ppps/add', {
      ppp: expect.objectContaining({ type: 'pppoe', ports: ['em1'], username: 'u' }),
    })
    // The list of every kind shows it.
    expect(getJson).toHaveBeenCalledWith('/tensense/ppps/search')

    await editor.open('pptp2')
    await editor.save(editor.detail!.form)
    expect(postJson).toHaveBeenCalledWith(
      '/tensense/ppps/set/{id}',
      { ppp: expect.objectContaining({ type: 'pptp' }) },
      { id: 'pptp2' }
    )
  })

  it('reads a modem: its one port and its parameters as text, its serial devices', async () => {
    const { editor: modemEditor } = useModemStore()
    await modemEditor.open('ppp3')
    expect(getJson).toHaveBeenCalledWith('/tensense/ppps/get_modem/{id}', { id: 'ppp3' })
    expect(modemEditor.detail?.options).toEqual({ port: serial })
    expect(modemEditor.detail?.form).toMatchObject({ port: '/dev/cuaU0', mtu: '1500', apn: '' })
  })

  it('saves a new modem with add_modem, and a stored one by its device', async () => {
    const { editor } = useModemStore()
    await editor.open()
    expect(editor.detail?.form).toMatchObject({ port: '', phone: '', password_clear: false })
    await editor.save({ ...editor.detail!.form, port: '/dev/cuaU0', phone: '*99#' })
    expect(postJson).toHaveBeenCalledWith('/tensense/ppps/add_modem', {
      modem: expect.objectContaining({ port: '/dev/cuaU0', phone: '*99#', password_clear: '0' }),
    })

    await editor.open('ppp3')
    await editor.save(editor.detail!.form)
    expect(postJson).toHaveBeenCalledWith(
      '/tensense/ppps/set_modem/{id}',
      { modem: expect.objectContaining({ port: '/dev/cuaU0' }) },
      { id: 'ppp3' }
    )
  })

  it('removes a link, or says why the firewall keeps it', async () => {
    const { removal } = usePppListStore()
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    vi.mocked(getJson).mockResolvedValue({ rows: [] })
    expect(await removal.run('pptp2')).toBe(true)
    expect(postJson).toHaveBeenCalledWith('/tensense/ppps/del/{id}', {}, { id: 'pptp2' })

    vi.mocked(postJson).mockResolvedValue({ result: 'failed', messages: ['It is in use.'] })
    expect(await removal.run('pppoe0')).toBe(false)
  })
})

describe('wireLink', () => {
  const form = {
    type: 'pppoe',
    ports: ['em0', 'em1'],
    descr: '',
    username: 'u',
    password: '',
    password_set: true,
    provider: 'isp',
    hostuniq: '',
    localip: ['10.0.0.1'],
    mtu: ['1492', '1480', 'left over'],
    ondemand: true,
    tcpmssfix: false,
  }

  it("sends the type's fields, a check box as 0/1, never what is only read", () => {
    const body = wireLink(form)
    expect(body).toMatchObject({ type: 'pppoe', provider: 'isp', ondemand: '1', tcpmssfix: '0' })
    expect(body).not.toHaveProperty('password_set')
    expect(wireLink({ ...form, type: 'pptp' })).not.toHaveProperty('provider')
  })

  it('sends a value of each port for each port, in their order', () => {
    const body = wireLink(form)
    expect(body.localip).toEqual(['10.0.0.1', ''])
    expect(body.mtu).toEqual(['1492', '1480'])
  })
})

describe('wireModem', () => {
  it('sends its fields as text, a check box as 0/1, never what is only read', () => {
    const body = wireModem({
      port: '/dev/cuaU0',
      phone: '*99#',
      mtu: '1500',
      password_set: true,
      password_clear: true,
    })
    expect(body).toMatchObject({
      port: '/dev/cuaU0',
      phone: '*99#',
      mtu: '1500',
      password_clear: '1',
    })
    expect(body).not.toHaveProperty('password_set')
    expect(body).not.toHaveProperty('localip')
  })
})
