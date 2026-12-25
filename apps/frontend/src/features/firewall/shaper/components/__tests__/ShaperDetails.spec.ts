import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import { expectListedFields, isOpen } from '@/tests/advancedPanels'
import { typeInto, verified } from '@/tests/saveButton'
import { useShaperStore } from '../../stores/shaper'
import PipeEditor from '../PipeEditor.vue'
import QueueEditor from '../QueueEditor.vue'
import ShaperRuleEditor from '../ShaperRuleEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const isCheck = (path: unknown) => String(path).startsWith('/tensense/model/')
const calls = () => vi.mocked(postJson).mock.calls.filter(([path]) => !isCheck(path))
const pick = (options: Record<string, string>, selected: string) =>
  Object.fromEntries(
    Object.entries(options).map(([key, value]) => [
      key,
      { value, selected: key === selected ? 1 : 0 },
    ])
  )
const masks = { none: '(none)', 'src-ip': 'source', 'dst-ip': 'destination' }

const pipe = {
  pipe: {
    enabled: '1',
    bandwidth: '100',
    bandwidthMetric: pick({ bit: 'bit/s', Kbit: 'kbit/s', Mbit: 'Mbit/s' }, 'Mbit'),
    queue: '',
    mask: pick(masks, 'dst-ip'),
    buckets: '',
    scheduler: pick({ '': 'Weighted Fair Queueing', fq_codel: 'FlowQueue-CoDel' }, ''),
    codel_enable: '0',
    codel_target: '',
    codel_interval: '',
    codel_ecn_enable: '0',
    fqcodel_quantum: '',
    fqcodel_limit: '',
    fqcodel_flows: '',
    pie_enable: '0',
    delay: '',
    description: 'Download',
  },
}
const queue = {
  queue: {
    enabled: '1',
    pipe: pick({ 'p-1': 'Download' }, 'p-1'),
    weight: '100',
    mask: pick(masks, 'none'),
    buckets: '',
    codel_enable: '0',
    codel_target: '',
    codel_interval: '',
    codel_ecn_enable: '0',
    pie_enable: '0',
    description: 'Bulk',
  },
}
const rule = {
  rule: {
    enabled: '1',
    sequence: '10',
    interface: pick({ lan: 'LAN', wan: 'WAN' }, 'wan'),
    interface2: pick({ '': 'none', lan: 'LAN' }, ''),
    proto: pick({ ip: 'ip', tcp: 'tcp' }, 'ip'),
    iplen: '',
    source: { any: { value: 'any', selected: 1 } },
    source_not: '0',
    src_port: 'any',
    destination: {
      '10.0.0.0/24': { value: '10.0.0.0/24', selected: 1 },
      '10.0.1.0/24': { value: '10.0.1.0/24', selected: 1 },
    },
    destination_not: '0',
    dst_port: 'any',
    dscp: pick({ be: 'Best Effort', ef: 'Expedited Forwarding' }, ''),
    direction: pick({ '': 'Both', in: 'In', out: 'Out' }, ''),
    target: pick({ 'p-1': 'Download', 'q-1': 'Bulk' }, 'q-1'),
    description: 'Inbound',
  },
}

beforeEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (String(path).includes('get_pipe')) return pipe
      return String(path).includes('get_queue') ? queue : rule
    })
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) => (isCheck(path) ? { result: 'ok' } : { result: 'saved' }))
  vi.mocked(postSearch).mockReset().mockResolvedValue({ rows: [] })
})

async function openDrawer(drawer: typeof PipeEditor, path: string, id: string) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(`${path}/edit/${id}`)
  mount(drawer, { props: { id }, attachTo: document.body, global: { plugins: [pinia, router] } })
  await flushPromises()
  return useShaperStore()
}

const field = (id: string) => document.querySelector<HTMLInputElement>(`#${id}`)
const submit = async () => {
  await verified()
  document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}

describe('the advanced fields', () => {
  it.each([
    ['pipe', PipeEditor, 'pipes', 10],
    ['queue', QueueEditor, 'queues', 4],
    ['rule', ShaperRuleEditor, 'rules', 4],
  ] as const)(
    'of a %s are in a panel, closed until one has to be corrected',
    async (kind, drawer, many, count) => {
      const store = await openDrawer(drawer, `/firewall/shaper/${many}`, 'x-1')
      const panels = [...document.querySelectorAll('.v-expansion-panel')]
      expect(panels.map(isOpen)).toEqual([false])
      expect(field(`firewall-shaper-${kind}-description`)!.closest('.v-expansion-panel')).toBeNull()
      await expectListedFields(store[many].editor, `firewall-shaper-${kind}`, count)
    }
  )
})

describe('PipeEditor', () => {
  it('shows a pipe', async () => {
    await openDrawer(PipeEditor, '/firewall/shaper/pipes', 'p-1')
    expect(field('firewall-shaper-pipe-bandwidth')!.value).toBe('100')
    expect(document.body.textContent).toContain('Mbit/s')
    expect(document.body.textContent).toContain('Total bandwidth for this pipe')
  })

  it('asks for digits where the model takes a number, by its rules', async () => {
    await openDrawer(PipeEditor, '/firewall/shaper/pipes', 'p-1')
    expect(field('firewall-shaper-pipe-bandwidth')!.inputMode).toBe('numeric')
    expect(field('firewall-shaper-pipe-description')!.inputMode).toBe('')
  })

  it('saves the pipe and leaves it to the apply', async () => {
    const { apply } = await openDrawer(PipeEditor, '/firewall/shaper/pipes', 'p-1')
    await typeInto(field('firewall-shaper-pipe-description'), 'Downstream')
    await submit()
    expect(calls()).toEqual([
      [
        '/trafficshaper/settings/set_pipe/{uuid}',
        {
          pipe: expect.objectContaining({
            enabled: '1',
            bandwidth: '100',
            bandwidthMetric: 'Mbit',
            mask: 'dst-ip',
            scheduler: '',
            description: 'Downstream',
          }),
        },
        { uuid: 'p-1' },
      ],
    ])
    expect(apply.pending).toBe(true)
  })
})

describe('ShaperRuleEditor', () => {
  it('shows a rule: its networks as chips, its target a pipe or queue', async () => {
    await openDrawer(ShaperRuleEditor, '/firewall/shaper/rules', 'r-1')
    const chips = [...document.querySelectorAll('.v-chip')].map((c) => c.textContent?.trim())
    expect(chips).toEqual(expect.arrayContaining(['any', '10.0.0.0/24', '10.0.1.0/24']))
    expect(document.body.textContent).toContain('Bulk')
    expect(document.body.textContent).toContain('target pipe or queue')
  })

  it('saves the networks as a list, as the firewall takes them', async () => {
    await openDrawer(ShaperRuleEditor, '/firewall/shaper/rules', 'r-1')
    await typeInto(field('firewall-shaper-rule-description'), 'Incoming')
    await submit()
    expect(calls()).toEqual([
      [
        '/trafficshaper/settings/set_rule/{uuid}',
        {
          rule: expect.objectContaining({
            interface: 'wan',
            source: 'any',
            destination: '10.0.0.0/24,10.0.1.0/24',
            target: 'q-1',
            dscp: '',
            description: 'Incoming',
          }),
        },
        { uuid: 'r-1' },
      ],
    ])
  })
})
