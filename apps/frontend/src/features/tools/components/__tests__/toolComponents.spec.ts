import { describe, expect, it, vi } from 'vitest'
import { text } from '@shared/i18n/message'
import { mount } from '@vue/test-utils'
import PingJobsTable from '../PingJobsTable.vue'
import ToolPage from '../ToolPage.vue'
import TraceResult from '../TraceResult.vue'
import ProbeResult from '../ProbeResult.vue'
import DnsResult from '../DnsResult.vue'

// The list tables read the route (the open record) and the router.
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => ({ params: {} }),
  useRouter: () => ({ push: vi.fn() }),
}))

describe('ToolPage', () => {
  it('shows the heading unless embedded and announces each error', () => {
    const page = mount(ToolPage, {
      props: { title: 'Ping', errors: [[text('Same')], null, [text('Same')]] },
      slots: { default: '<p>body</p>' },
    })
    expect(page.find('h1').text()).toBe('Ping')
    expect(page.findAll('.v-alert[role=alert]')).toHaveLength(2)
    expect(page.text()).toContain('body')
    expect(
      mount(ToolPage, { props: { title: 'Ping', embedded: true } })
        .find('h1')
        .exists()
    ).toBe(false)
  })
})

describe('PingJobsTable', () => {
  const job = {
    id: 'j1',
    running: true,
    hostname: 'example.org',
    source: '',
    description: '',
    sent: '3',
    received: '3',
    loss: '0',
    min: '1',
    avg: '1',
    max: '1',
    stddev: '0',
    lastError: '',
  }

  it('emits the action for a job and disables busy jobs', async () => {
    const table = mount(PingJobsTable, {
      props: { jobs: [job], loading: false, failed: false, busyIds: [] },
    })
    await table.find('button[aria-label="Stop ping of example.org"]').trigger('click')
    await table.find('button[aria-label="Remove ping of example.org"]').trigger('click')
    expect(table.emitted('stop')).toEqual([['j1']])
    expect(table.emitted('remove')).toEqual([['j1']])

    await table.setProps({ busyIds: ['j1'] })
    expect(
      table.find('button[aria-label="Stop ping of example.org"]').attributes('disabled')
    ).toBeDefined()
  })
})

describe('TraceResult', () => {
  it('shows progress while running and the hops afterwards', async () => {
    const wrapper = mount(TraceResult, {
      props: { running: true, result: null },
    })
    expect(wrapper.text()).toContain('Tracing, this can take up to 20 seconds')
    await wrapper.setProps({
      running: false,
      result: {
        hops: [{ ttl: '1', AS: '', host: 'gw', address: '10.0.0.1', probes: '1 ms' }],
        notice: '',
        error: 'timeout',
      },
    })
    expect(wrapper.find('.v-alert').text()).toBe('timeout')
    expect(wrapper.find('table').text()).toContain('10.0.0.1')
  })
})

describe('ProbeResult', () => {
  it('shows the outcome and the server text once done', async () => {
    const result = mount(ProbeResult, { props: { running: true, result: null } })
    expect(result.text()).toContain('Probing')
    await result.setProps({
      running: false,
      result: { message: 'Connection succeeded!', payload: 'SSH-2.0' },
    })
    expect(result.find('h2').text()).toBe('Response')
    expect(result.text()).toContain('Connection succeeded!')
    expect(result.find('pre').text()).toBe('SSH-2.0')
  })
})

describe('DnsResult', () => {
  const record = {
    type: 'A',
    name: 'example.org.',
    ttl: '92',
    data: '192.0.2.1',
    server: '10.0.0.53',
    queryTime: '17 msec',
  }

  it('lists the records, or says there are none', async () => {
    const result = mount(DnsResult, {
      props: { running: false, result: { records: [record], error: '' } },
    })
    expect(result.find('tbody th[scope=row]').text()).toBe('A')
    expect(result.text()).toContain('192.0.2.1')
    await result.setProps({ result: { records: [], error: '' } })
    expect(result.text()).toContain('No records found.')
  })

  it('marks an answer as an address only if it is one', () => {
    const records = [record, { ...record, type: 'TXT', data: 'v=spf1 -all' }]
    const result = mount(DnsResult, { props: { running: false, result: { records, error: '' } } })
    const codes = result.findAll('tbody code').map((code) => code.text())
    expect(codes).toEqual(['192.0.2.1', '10.0.0.53', '10.0.0.53'])
    expect(result.text()).toContain('v=spf1 -all')
  })

  it('shows the failure instead of a table', () => {
    const result = mount(DnsResult, {
      props: { running: false, result: { records: [], error: 'could not resolve' } },
    })
    expect(result.find('table').exists()).toBe(false)
    expect(result.text()).toContain('could not resolve')
  })
})
