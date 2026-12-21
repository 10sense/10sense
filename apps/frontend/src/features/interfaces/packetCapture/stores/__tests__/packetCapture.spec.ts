import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { rendered } from '@/tests/messages'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn(), getFile: vi.fn() }))
vi.mock('@/lib/api', () => api)

import { usePacketCaptureStore } from '../packetCapture'

/** `get` of a new job, as PacketCapture.xml answers it. */
const form = {
  packetcapture: {
    settings: {
      interface: {
        vtnet0: { value: 'vtnet0 [LAN]', selected: 0 },
        vtnet1: { value: 'vtnet1 [WAN]', selected: 0 },
      },
      description: '',
      promiscuous: '0',
      fam: {
        any: { value: 'Any', selected: 1 },
        ip: { value: 'IPv4 only', selected: 0 },
      },
      protocol_not: '0',
      protocol: {
        any: { value: 'any', selected: 1 },
        tcp: { value: 'TCP', selected: 0 },
      },
      host: '',
      port_not: '0',
      port: '',
      snaplen: '',
      count: '100',
    },
  },
}

const jobRow = {
  id: 'job1',
  status: 'running',
  interface: 'vtnet0,vtnet1',
  description: 'DNS',
  promiscuous: '1',
  fam: 'ip',
  protocol_not: '0',
  protocol: 'udp',
  host: '',
  port_not: '1',
  port: '53',
  snaplen: '',
  count: '100',
}

describe('Packet capture store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('lists the jobs with their settings', async () => {
    api.getJson.mockResolvedValue({ rows: [jobRow, { id: 'job2', status: 'stopped' }] })
    const { list } = usePacketCaptureStore()
    await list.load()
    expect(api.getJson).toHaveBeenCalledWith('/diagnostics/packet_capture/search_jobs')
    expect(list.rows).toEqual([
      {
        id: 'job1',
        running: true,
        description: 'DNS',
        interfaces: ['vtnet0', 'vtnet1'],
        promiscuous: true,
        fam: 'ip',
        protocol: 'udp',
        protocolNot: false,
        host: '',
        port: '53',
        portNot: true,
        snaplen: '',
        count: '100',
      },
      // A job stored by an older release, without some of the settings.
      expect.objectContaining({ id: 'job2', running: false, interfaces: [], count: '' }),
    ])
  })

  it('stores a new job, then starts it', async () => {
    api.getJson.mockImplementation(async (path: string) =>
      path === '/diagnostics/packet_capture/get' ? form : { rows: [] }
    )
    api.postJson.mockImplementation(async (path: string) =>
      path === '/diagnostics/packet_capture/set'
        ? { result: 'ok', uuid: 'new' }
        : { status: 'ok', started_processes: 1 }
    )
    const { editor } = usePacketCaptureStore()
    await editor.open()
    expect(editor.detail?.form['settings.count']).toBe('100')

    const saved = await editor.save({
      ...editor.detail!.form,
      'settings.interface': ['vtnet0'],
      'settings.port': '53',
    })
    expect(saved).toBe(true)
    expect(api.postJson).toHaveBeenNthCalledWith(
      1,
      '/diagnostics/packet_capture/set',
      expect.objectContaining({
        packetcapture: expect.objectContaining({
          settings: expect.objectContaining({ interface: 'vtnet0', port: '53', count: '100' }),
        }),
      })
    )
    expect(api.postJson).toHaveBeenNthCalledWith(
      2,
      '/diagnostics/packet_capture/start/{jobid}',
      {},
      { jobid: 'new' }
    )
    // The list shows the new job.
    expect(api.getJson).toHaveBeenCalledWith('/diagnostics/packet_capture/search_jobs')
  })

  it('captures any address family unless chosen otherwise', async () => {
    // The model has no default family: none is selected.
    const settings = {
      ...form.packetcapture.settings,
      fam: { any: { value: 'Any', selected: 0 }, ip: { value: 'IPv4 only', selected: 0 } },
    }
    api.getJson.mockResolvedValue({ packetcapture: { settings } })
    const { editor } = usePacketCaptureStore()
    await editor.open()
    expect(editor.detail?.form['settings.fam']).toBe('any')
  })

  it('shows the validations of the firewall at their fields, and starts nothing', async () => {
    api.getJson.mockResolvedValue(form)
    api.postJson.mockResolvedValue({
      result: 'failed',
      validations: { 'packetcapture.settings.port': 'Value out of range.' },
    })
    const { editor } = usePacketCaptureStore()
    await editor.open()
    const saved = await editor.save({
      ...editor.detail!.form,
      'settings.interface': ['vtnet0'],
    })
    expect(saved).toBe(false)
    expect(editor.validations).toEqual({ 'settings.port': 'Value out of range.' })
    expect(api.postJson).toHaveBeenCalledTimes(1)
  })

  it('says why a stored job did not start', async () => {
    api.getJson.mockImplementation(async (path: string) =>
      path === '/diagnostics/packet_capture/get' ? form : { rows: [] }
    )
    api.postJson.mockImplementation(async (path: string) =>
      path === '/diagnostics/packet_capture/set'
        ? { result: 'ok', uuid: 'new' }
        : { status: 'failed', status_msg: 'already active (pids: 42)' }
    )
    const { editor } = usePacketCaptureStore()
    await editor.open()
    expect(await editor.save({ ...editor.detail!.form, 'settings.interface': ['vtnet0'] })).toBe(
      false
    )
    expect(rendered(editor.saveError)).toBe(
      'The firewall did not start the capture. already active (pids: 42)'
    )
  })

  it('starts the stored job on a second try, rather than storing another', async () => {
    api.getJson.mockImplementation(async (path: string) =>
      path === '/diagnostics/packet_capture/get' ? form : { rows: [] }
    )
    api.postJson.mockImplementation(async (path: string) =>
      path === '/diagnostics/packet_capture/set'
        ? { result: 'ok', uuid: 'new' }
        : { status: 'failed', status_msg: 'already active (pids: 42)' }
    )
    const { editor } = usePacketCaptureStore()
    await editor.open()
    const values = { ...editor.detail!.form, 'settings.interface': ['vtnet0'] }
    expect(await editor.save(values)).toBe(false)

    api.postJson.mockResolvedValue({ status: 'ok' })
    expect(await editor.save(values)).toBe(true)
    const paths = api.postJson.mock.calls.map(([path]) => path)
    expect(paths).toEqual([
      '/diagnostics/packet_capture/set',
      '/diagnostics/packet_capture/start/{jobid}',
      '/diagnostics/packet_capture/start/{jobid}',
    ])
  })

  it('replaces a job that did not start once the form is edited', async () => {
    api.getJson.mockImplementation(async (path: string) =>
      path === '/diagnostics/packet_capture/get' ? form : { rows: [] }
    )
    let created = 0
    api.postJson.mockImplementation(async (path: string) =>
      path === '/diagnostics/packet_capture/set'
        ? { result: 'ok', uuid: `job${++created}` }
        : path.includes('/start/') && created === 1
          ? { status: 'failed' }
          : { status: 'ok' }
    )
    const { editor } = usePacketCaptureStore()
    await editor.open()
    const values = { ...editor.detail!.form, 'settings.interface': ['vtnet0'] }
    expect(await editor.save(values)).toBe(false)
    expect(await editor.save({ ...values, 'settings.port': '53' })).toBe(true)
    expect(api.postJson.mock.calls.map(([path, , params]) => [path, params?.jobid])).toEqual([
      ['/diagnostics/packet_capture/set', undefined],
      ['/diagnostics/packet_capture/start/{jobid}', 'job1'],
      ['/diagnostics/packet_capture/remove/{jobid}', 'job1'],
      ['/diagnostics/packet_capture/set', undefined],
      ['/diagnostics/packet_capture/start/{jobid}', 'job2'],
    ])
  })

  it('has not loaded the jobs after a failed load', async () => {
    api.getJson.mockRejectedValue(new Error('timeout'))
    const store = usePacketCaptureStore()
    await store.list.load()
    expect(store.isLoaded).toBe(false)
    api.getJson.mockResolvedValue({ rows: [] })
    await store.list.load()
    expect(store.isLoaded).toBe(true)
  })

  it('reads a job without files yet as no packets', async () => {
    // PHP encodes capture.py's empty `interfaces` object as an array.
    api.getJson.mockResolvedValue({ status: 'ok', settings: {}, interfaces: [] })
    const { packets } = usePacketCaptureStore()
    await packets.load('job1', 'normal')
    expect(packets.error).toBeNull()
    expect(packets.data).toEqual([])
  })

  it('stops a job and reloads the list', async () => {
    api.postJson.mockResolvedValue({ status: 'ok' })
    api.getJson.mockResolvedValue({ rows: [{ ...jobRow, status: 'stopped' }] })
    const { control, list } = usePacketCaptureStore()
    expect(await control.run('stop', 'job1')).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith(
      '/diagnostics/packet_capture/stop/{jobid}',
      {},
      { jobid: 'job1' }
    )
    expect(list.rows[0]?.running).toBe(false)
  })

  it('reads the packets of each interface at the level of detail asked', async () => {
    api.getJson.mockResolvedValue({
      status: 'ok',
      interfaces: {
        vtnet0: {
          name: 'LAN',
          rows: [
            {
              timestamp: '2026-12-21T14:00:00.123456',
              esrc: 'bc:24:11:00:00:01',
              edst: 'bc:24:11:00:00:02',
              raw: 'IP 10.0.0.2.5353 > 10.0.0.1.53: UDP, length 40\n',
              fam: 'ip',
            },
          ],
        },
      },
    })
    const { packets } = usePacketCaptureStore()
    await packets.load('job1', 'high')
    expect(api.getJson).toHaveBeenCalledWith('/diagnostics/packet_capture/view/{jobid}/{detail}', {
      jobid: 'job1',
      detail: 'high',
    })
    expect(packets.data).toEqual([
      {
        device: 'vtnet0',
        name: 'LAN',
        packets: [
          {
            timestamp: '2026-12-21T14:00:00.123456',
            src: 'bc:24:11:00:00:01',
            dst: 'bc:24:11:00:00:02',
            raw: 'IP 10.0.0.2.5353 > 10.0.0.1.53: UDP, length 40',
          },
        ],
      },
    ])
  })

  it('never lists the jobs while it reads packets, which the firewall would take for a capture', async () => {
    let finishView!: (value: unknown) => void
    api.getJson.mockImplementation((path: string) =>
      path.includes('/view/')
        ? new Promise((resolve) => (finishView = resolve))
        : Promise.resolve({ rows: [] })
    )
    const { list, packets } = usePacketCaptureStore()
    const viewing = packets.load('job1', 'normal')
    const listing = list.load()
    await Promise.resolve()
    await Promise.resolve()
    expect(api.getJson.mock.calls.map(([path]) => path)).toEqual([
      '/diagnostics/packet_capture/view/{jobid}/{detail}',
    ])
    finishView({ status: 'ok', interfaces: [] })
    await Promise.all([viewing, listing])
    expect(api.getJson).toHaveBeenLastCalledWith('/diagnostics/packet_capture/search_jobs')
  })

  it('fails to read the packets of a job the firewall does not know', async () => {
    api.getJson.mockResolvedValue({ status: 'failed' })
    const { packets } = usePacketCaptureStore()
    await packets.load('gone', 'normal')
    expect(packets.data).toBeNull()
    expect(rendered(packets.error)).toMatch(/^Could not load the captured packets\./)
  })
})
