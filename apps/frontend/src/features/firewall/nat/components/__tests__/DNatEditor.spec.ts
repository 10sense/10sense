import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import { expectListedFields, isOpen } from '@/tests/advancedPanels'
import { typeInto, verified } from '@/tests/saveButton'
import { useDNatStore } from '../../stores/dNat'
import DNatEditor from '../DNatEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const isCheck = (path: unknown) => String(path).startsWith('/tensense/model/')
const calls = () => vi.mocked(postJson).mock.calls.filter(([path]) => !isCheck(path))
const option = (selected: string[], values: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(values).map(([value, label]) => [
      value,
      { value: label, selected: selected.includes(value) ? 1 : 0 },
    ])
  )

beforeEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (String(path).endsWith('list_network_select_options'))
        return { networks: { label: 'Networks', items: { wanip: 'WAN address' } } }
      if (String(path).endsWith('list_port_select_options'))
        return { ports: { label: 'Ports', items: { '': 'any', https: 'HTTPS (443)' } } }
      return {
        rule: {
          sequence: '10',
          disabled: '1',
          nordr: '0',
          interface: option(['wan', 'opt1'], { lan: 'LAN', wan: 'WAN', opt1: 'DMZ' }),
          ipprotocol: option(['inet'], { '': 'any', inet: 'IPv4' }),
          protocol: option(['tcp'], { '': 'any', tcp: 'TCP' }),
          source: { network: '', address: '', port: '', not: '0' },
          destination: { network: 'wanip', address: '', port: 'https', not: '1' },
          target: '10.0.0.10',
          'local-port': '8443',
          poolopts: option([''], { '': 'Default' }),
          log: '0',
          category: option([], { c1: 'Servers' }),
          categories: '',
          descr: 'Web',
          tag: '',
          tagged: '',
          nosync: '0',
          natreflection: option([''], { '': 'Use system default', disable: 'Disable' }),
          pass: option([''], { '': 'Manual', pass: 'Pass' }),
          audit: { userdata: { note: '' } },
        },
      }
    })
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) => (isCheck(path) ? { result: 'ok' } : { result: 'saved' }))
  vi.mocked(postSearch).mockReset().mockResolvedValue({ rows: [] })
})

async function openDrawer(id: string) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(`/firewall/nat/destination-nat/edit/${id}`)
  mount(DNatEditor, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return { apply: useDNatStore().apply }
}

const field = (name: string) =>
  document.getElementById(`firewall-d-nat-${name}`) as HTMLInputElement | null

describe('DNatEditor', () => {
  it('shows a rule with its own names: disabled, nested source and destination', async () => {
    await openDrawer('r1')
    expect(field('disabled')!.checked).toBe(true)
    expect(field('descr')!.value).toBe('Web')
    expect(field('destination.not')!.checked).toBe(true)
    expect(field('destination.network')!.value).toBe('WAN address')
    expect(field('destination.port')!.value).toBe('HTTPS (443)')
    expect(field('local-port')!.value).toBe('8443')
    expect(document.body.textContent).toContain('DMZ')
  })

  it('has its advanced options in a panel, closed at first', async () => {
    await openDrawer('r1')
    const panels = [...document.querySelectorAll('.v-expansion-panel')]
    expect(panels.map(isOpen)).toEqual([false])
    for (const key of ['sequence', 'poolopts', 'log', 'pass']) {
      expect(field(key)!.closest('.v-expansion-panel'), key).toBeNull()
    }
  })

  it('opens the panel for each of its fields that has to be corrected', async () => {
    await openDrawer('r1')
    await expectListedFields(useDNatStore().editor, 'firewall-d-nat', 5)
  })

  it('saves the rule nested as the firewall keeps it, and leaves it to apply', async () => {
    const { apply } = await openDrawer('r1')
    await typeInto(field('descr'), 'Website')
    await verified()
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(calls()).toEqual([
      [
        '/firewall/d_nat/set_rule/{uuid}',
        {
          rule: expect.objectContaining({
            disabled: '1',
            descr: 'Website',
            interface: 'wan,opt1',
            ipprotocol: 'inet',
            protocol: 'tcp',
            source: { not: '0', network: '', port: '' },
            destination: { not: '1', network: 'wanip', port: 'https' },
            target: '10.0.0.10',
            'local-port': '8443',
            pass: '',
          }),
        },
        { uuid: 'r1' },
      ],
    ])
    expect(apply.pending).toBe(true)
  })
})
