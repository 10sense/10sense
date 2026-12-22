import { computed } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getJson } from '@/lib/api'
import ChartView from '@/features/app/components/charts/ChartView.vue'
import type { ChartConfig } from '@/features/app/components/charts/chartjs'
import DiskWidget from '../DiskWidget.vue'
import FirewallStatesWidget from '../FirewallStatesWidget.vue'
import MemoryWidget from '../MemoryWidget.vue'
import SwapWidget from '../SwapWidget.vue'
import ThermalSensorsWidget from '../ThermalSensorsWidget.vue'
import { mountWidget } from './mountWidget'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

const answer = (answers: Record<string, unknown>) =>
  vi.mocked(getJson).mockImplementation(async (path: string) => answers[path] ?? {})

type Wrapper = Awaited<ReturnType<typeof mountWidget>>
const gauge = (wrapper: Wrapper) => {
  const config = wrapper.getComponent(ChartView).props('config') as ChartConfig
  return {
    labels: config.data.labels,
    values: config.data.datasets[0]?.data,
    slots: config.data.datasets[0]?.colorSlots,
  }
}
/** The widget's text, without the tile's title, its blocks apart. */
const text = (wrapper: Wrapper) =>
  wrapper
    .findAll('div, p, span')
    .filter((el) => el.element.children.length === 0)
    .map((el) => el.text())
    .join(' ')
    .replace(/\s+/g, ' ')

describe('resource widgets', () => {
  afterEach(() => vi.mocked(getJson).mockReset())

  it('Memory: what is used, ZFS ARC apart, and what is free', async () => {
    answer({
      '/diagnostics/system/system_resources': {
        memory: { total_frmt: '2000', used_frmt: '800', arc_frmt: '300' },
      },
    })
    const wrapper = await mountWidget(MemoryWidget)

    expect(gauge(wrapper)).toEqual({
      labels: ['Used', 'ARC', 'Free'],
      values: [500, 300, 1200],
      slots: [2, 6, null],
    })
    expect(text(wrapper)).toContain('25%')
    expect(text(wrapper)).toContain('500 MiB / 1.95 GiB')
    wrapper.unmount()
  })

  it('Swap: says so when there is none', async () => {
    answer({ '/diagnostics/system/system_swap': { swap: [] } })
    const wrapper = await mountWidget(SwapWidget)

    expect(text(wrapper)).toContain('No swap is configured.')
    expect(wrapper.findComponent(ChartView).exists()).toBe(false)
    wrapper.unmount()
  })

  it('Firewall states: in use of the limit', async () => {
    answer({ '/diagnostics/firewall/pf_states': { current: '50', limit: '200' } })
    const wrapper = await mountWidget(FirewallStatesWidget)

    expect(gauge(wrapper).values).toEqual([50, 150])
    expect(text(wrapper)).toContain('25% 50 / 200')
    wrapper.unmount()
  })

  it('writes a small share with two decimals, as upstream', async () => {
    answer({ '/diagnostics/firewall/pf_states': { current: '52', limit: '199700' } })
    const wrapper = await mountWidget(FirewallStatesWidget)

    expect(text(wrapper)).toContain('0.03% 52 / 199,700')
    wrapper.unmount()
  })

  describe('Disk', () => {
    const disks = {
      devices: [
        {
          device: 'zroot/ROOT/default',
          type: 'zfs',
          mountpoint: '/',
          total_bytes: 4096,
          used_bytes: 1024,
          used_pct: 25,
        },
        {
          device: '/dev/gpt/efiboot0',
          type: 'msdosfs',
          mountpoint: '/boot/efi',
          total_bytes: 2048,
          used_bytes: 1024,
          used_pct: 50,
        },
      ],
    }

    it('narrow: the root file system as a gauge, by df share', async () => {
      answer({ '/diagnostics/system/system_disk': disks })
      const wrapper = await mountWidget(DiskWidget)

      expect(gauge(wrapper).values).toEqual([1024, 3072])
      expect(text(wrapper)).toContain('25% 1 KiB / 4 KiB')
      wrapper.unmount()
    })

    it('from three columns: a bar per file system', async () => {
      answer({ '/diagnostics/system/system_disk': disks })
      const wrapper = await mountWidget(DiskWidget, {}, { columns: computed(() => 3) })

      expect(wrapper.findComponent(ChartView).exists()).toBe(false)
      const bars = wrapper.findAll(':not(.v-card__loader) > [role=progressbar]')
      expect(bars.map((bar) => bar.attributes('aria-valuenow'))).toEqual(['25', '50'])
      expect(text(wrapper)).toContain('/boot/efi [msdosfs] 1 KiB / 2 KiB')
      wrapper.unmount()
    })
  })

  describe('Thermal sensors', () => {
    const sensors = [
      {
        device: 'dev.cpu.0.temperature',
        device_seq: 0,
        type: 'cpu',
        type_translated: 'CPU',
        temperature: '45.0',
      },
      {
        device: 'dev.cpu.1.temperature',
        device_seq: 1,
        type: 'cpu',
        type_translated: 'CPU',
        temperature: '82.0',
      },
    ]

    it('the chosen sensors, coloured by how hot they are', async () => {
      answer({ '/diagnostics/system/system_temperature': sensors })
      const wrapper = await mountWidget(ThermalSensorsWidget, {
        sensors: ['dev.cpu.1.temperature'],
      })

      const bars = wrapper.findAll(':not(.v-card__loader) > [role=progressbar]')
      expect(bars).toHaveLength(1)
      expect(bars[0]?.attributes('aria-label')).toBe('CPU 1')
      expect(bars[0]?.find('.v-progress-linear__determinate').classes()).toContain('bg-error')
      expect(text(wrapper)).toContain('82 °C')
      wrapper.unmount()
    })

    it('where to make them available when there are none', async () => {
      answer({ '/diagnostics/system/system_temperature': [] })
      const wrapper = await mountWidget(ThermalSensorsWidget)

      expect(wrapper.get('a').text()).toBe('Thermal sensors not available or not configured.')
      wrapper.unmount()
    })
  })
})
