import { computed } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getJson, streamEvents } from '@/lib/api'
import ChartView from '@/features/app/components/charts/ChartView.vue'
import type { ChartConfig } from '@/features/app/components/charts/chartjs'
import { getActivePinia } from 'pinia'
import { useDashboardStore } from '../../stores/dashboardStore'
import CpuWidget from '../CpuWidget.vue'
import FirewallWidget from '../FirewallWidget.vue'
import HealthGraphWidget from '../HealthGraphWidget.vue'
import InterfaceStatisticsWidget from '../InterfaceStatisticsWidget.vue'
import TrafficWidget from '../TrafficWidget.vue'
import { mountWidget } from './mountWidget'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  streamEvents: vi.fn(),
}))

const answer = (answers: Record<string, unknown>) =>
  vi
    .mocked(getJson)
    .mockImplementation(
      async (path: string, params?: Record<string, string>) =>
        answers[path.replace(/\{(\w+)\}/g, (_, name: string) => params?.[name] ?? '')] ?? {}
    )

type Wrapper = Awaited<ReturnType<typeof mountWidget>>
const configs = (wrapper: Wrapper) =>
  wrapper.findAllComponents(ChartView).map((chart) => chart.props('config') as ChartConfig)

const counters = (name: string, packets: number) => ({
  name,
  'bytes received': 1024,
  'bytes transmitted': 2048,
  'packets received': packets,
  'packets transmitted': packets,
  'input errors': 0,
  'output errors': 1,
  collisions: 0,
})
const traffic = {
  interfaces: { lan: counters('LAN', 10), wan: counters('WAN', 30), opt1: counters('DMZ', 5) },
  time: 1000,
}

describe('chart widgets', () => {
  afterEach(() => {
    vi.mocked(getJson).mockReset()
    vi.mocked(streamEvents).mockReset()
  })

  it('CPU: the model, and a live graph of each share chosen from the stream', async () => {
    let send: (data: string) => void = () => {}
    vi.mocked(streamEvents).mockImplementation(async (_path, onData) => {
      send = onData
      await new Promise(() => {})
    })
    answer({ '/diagnostics/cpu_usage/get_cputype': ['QEMU (1 cores, 1 threads)'] })
    const wrapper = await mountWidget(CpuWidget, { graphs: ['total', 'sys'] })
    expect(streamEvents).toHaveBeenCalledWith(
      '/diagnostics/cpu_usage/stream',
      expect.any(Function),
      expect.any(AbortSignal),
      undefined,
      undefined
    )

    send('{"total":53,"user":37,"nice":0,"sys":16,"intr":0,"idle":47}')
    await flushPromises()

    expect(wrapper.text()).toContain('QEMU (1 cores, 1 threads)')
    expect(wrapper.findAll('h3').map((h) => h.text())).toEqual(['Total', 'System'])
    const [total, sys] = configs(wrapper)
    expect(total?.data.datasets[0]?.data).toEqual([{ x: expect.any(Number), y: 53 }])
    expect(sys?.data.datasets[0]?.data).toEqual([{ x: expect.any(Number), y: 16 }])
    wrapper.unmount()
  })

  it('CPU: says that the dashboard is paused, in place of a skeleton', async () => {
    answer({})
    useDashboardStore().paused = true
    const wrapper = await mountWidget(CpuWidget, {}, {}, getActivePinia()!)
    expect(wrapper.text()).toContain('Paused. Resume the dashboard to load this widget.')
    expect(streamEvents).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('CPU: closes its stream when the tile goes', async () => {
    let signal: AbortSignal | undefined
    vi.mocked(streamEvents).mockImplementation(async (_path, _onData, aborted) => {
      signal = aborted
      await new Promise(() => {})
    })
    answer({})
    const wrapper = await mountWidget(CpuWidget)
    expect(signal?.aborted).toBe(false)

    wrapper.unmount()
    expect(signal?.aborted).toBe(true)
  })

  it('Traffic: LAN and WAN by default, in and out', async () => {
    answer({ '/diagnostics/traffic/interface': traffic })
    const wrapper = await mountWidget(TrafficWidget)

    const [incoming, outgoing] = configs(wrapper)
    expect(incoming?.data.datasets.map(({ label }) => label)).toEqual(['LAN', 'WAN'])
    expect(outgoing?.data.datasets.map(({ label }) => label)).toEqual(['LAN', 'WAN'])
    wrapper.unmount()
  })

  describe('Interface statistics', () => {
    it('narrow: a donut of the packets each interface moved, the most first', async () => {
      answer({ '/diagnostics/traffic/interface': traffic })
      const wrapper = await mountWidget(InterfaceStatisticsWidget)

      const [pie] = configs(wrapper)
      expect(pie?.data.labels).toEqual(['WAN', 'LAN', 'DMZ'])
      expect(pie?.data.datasets[0]?.data).toEqual([60, 20, 10])
      wrapper.unmount()
    })

    it('wide: a table of the counters', async () => {
      answer({ '/diagnostics/traffic/interface': traffic })
      const wrapper = await mountWidget(
        InterfaceStatisticsWidget,
        {},
        { width: computed(() => 700) }
      )

      expect(wrapper.findComponent(ChartView).exists()).toBe(false)
      const lan = wrapper
        .findAll('tbody tr')[0]!
        .findAll('th, td')
        .map((cell) => cell.text())
      expect(lan).toEqual(['LAN', '1 KiB', '2 KiB', '10', '10', '0', '1', '0'])
      wrapper.unmount()
    })
  })

  it('Health graph: the report chosen, or the first of its category, named in the title', async () => {
    answer({
      '/diagnostics/systemhealth/get_rrd_list': {
        data: { system: ['system-memory', 'system-states'], traffic: ['lan'] },
        files: [],
        interfaces: { lan: { descr: 'LAN' } },
      },
      '/diagnostics/systemhealth/get_system_health/lan-traffic/1': {
        set: {
          data: [
            {
              key: 'in',
              values: [
                [1000, 5],
                [2000, 6],
              ],
            },
            {
              key: 'out',
              values: [
                [1000, 1],
                [2000, 2],
              ],
            },
          ],
        },
      },
    })
    const wrapper = await mountWidget(HealthGraphWidget, {
      category: 'traffic',
      subject: 'gone',
      granularity: '1',
    })

    expect(getJson).toHaveBeenCalledWith(
      '/diagnostics/systemhealth/get_system_health/{rrd}/{detail}',
      { rrd: 'lan-traffic', detail: '1' }
    )
    expect(wrapper.find('h2').text()).toBe('Health: Traffic — LAN')
    expect(configs(wrapper)[0]?.data.datasets.map(({ label }) => label)).toEqual(['in', 'out'])
    wrapper.unmount()
  })

  it('Health graph: says when the reports could not be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(getJson).mockRejectedValue(new Error('no'))
    const wrapper = await mountWidget(HealthGraphWidget)
    expect(wrapper.text()).toContain('Could not load data from the firewall.')
    expect(wrapper.text()).not.toContain('No health reports are collected.')
    wrapper.unmount()
  })

  describe('Firewall', () => {
    const entry = (id: string, rid: string, label: string, action: string) => ({
      __digest__: id,
      __timestamp__: '2026-12-22T10:00:00',
      rid,
      label,
      action,
      interface: 'vtnet0',
      src: '10.0.0.2',
      dst: '10.0.0.1',
      dstport: '53',
    })
    const log = [
      entry('3', 'r1', 'Allow DNS', 'pass'),
      entry('2', 'r2', 'Default deny', 'block'),
      entry('1', 'r1', 'Allow DNS', 'pass'),
    ]

    it('narrow: a donut of the rules, coloured by action when asked', async () => {
      answer({
        '/diagnostics/firewall/log': log,
        '/diagnostics/interface/get_interface_names': { vtnet0: 'WAN' },
      })
      const wrapper = await mountWidget(FirewallWidget, { colorscheme: 'semantic' })

      const [pie] = configs(wrapper)
      expect(pie?.data.labels).toEqual(['Allow DNS (WAN)', 'Default deny (WAN)'])
      expect(pie?.data.datasets[0]?.data).toEqual([2, 1])
      expect(pie?.data.datasets[0]?.colorSlots).toEqual([6, 12])
      wrapper.unmount()
    })

    it('wide: the newest entries and the rules that matched most', async () => {
      answer({
        '/diagnostics/firewall/log': log,
        '/diagnostics/interface/get_interface_names': { vtnet0: 'WAN' },
      })
      const wrapper = await mountWidget(FirewallWidget, {}, { width: computed(() => 700) })

      const [entries, rules] = wrapper.findAll('tbody')
      expect(entries!.findAll('tr')).toHaveLength(3)
      expect(entries!.find('tr').text()).toContain('10.0.0.1:53')
      const cells = (tr: ReturnType<Wrapper['find']>) =>
        tr.findAll('td').map((td) => td.text().replace(/\s+/g, ' '))
      expect(rules!.findAll('tr').map(cells)).toEqual([
        ['pass Allow DNS', '2'],
        ['block Default deny', '1'],
      ])
      wrapper.unmount()
    })
  })
})
