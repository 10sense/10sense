import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import { expectListedFields, isOpen } from '@/tests/advancedPanels'
import { typeInto, verified } from '@/tests/saveButton'
import { useSourceNatStore } from '../../stores/sourceNat'
import SourceNatEditor from '../SourceNatEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const isCheck = (path: unknown) => String(path).startsWith('/tensense/model/')
const calls = () => vi.mocked(postJson).mock.calls.filter(([path]) => !isCheck(path))
const option = (selected: string, values: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(values).map(([value, label]) => [
      value,
      { value: label, selected: value === selected ? 1 : 0 },
    ])
  )

beforeEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (String(path).endsWith('list_network_select_options'))
        return { networks: { label: 'Networks', items: { any: 'any', lan: 'LAN network' } } }
      if (String(path).endsWith('list_port_select_options'))
        return { ports: { label: 'Ports', items: { '': 'any', https: 'HTTPS (443)' } } }
      return {
        rule: {
          enabled: '1',
          nonat: '0',
          nosync: '0',
          sequence: '100',
          interface: option('wan', { wan: 'WAN', lan: 'LAN' }),
          ipprotocol: option('inet', { inet: 'IPv4', inet6: 'IPv6' }),
          protocol: option('TCP', { any: 'any', TCP: 'TCP' }),
          source_net: 'lan',
          source_not: '0',
          source_port: '',
          destination_net: 'any',
          destination_not: '0',
          destination_port: 'https',
          target: '',
          target_port: '',
          poolopts: option('', { '': 'None', 'round-robin': 'Round Robin' }),
          poolopts_sourcehashkey: '',
          staticnatport: '1',
          log: '0',
          categories: option('', { c1: 'Servers' }),
          tag: '',
          tagged: '',
          'endpoint-independent': '1',
          description: 'Web out',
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
  await router.push(`/firewall/nat/source-nat/edit/${id}`)
  mount(SourceNatEditor, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return { apply: useSourceNatStore().apply }
}

const field = (name: string) =>
  document.querySelector<HTMLInputElement>(`#firewall-source-nat-${name}`)

describe('SourceNatEditor', () => {
  it("shows a rule in upstream's sections, the advanced fields in closed panels", async () => {
    await openDrawer('r1')
    const text = document.body.textContent
    for (const section of ['Interface', 'Source', 'Destination', 'Translation', 'Options']) {
      expect(text).toContain(section)
    }
    expect(field('source_net')!.value).toBe('LAN network')
    expect(field('destination_port')!.value).toBe('HTTPS (443)')
    expect(field('target')!.placeholder).toBe('Interface address')
    expect(field('endpoint-independent')!.checked).toBe(true)
    const panels = [...document.querySelectorAll('.v-expansion-panel')]
    expect(panels.map(isOpen)).toEqual([false, false])
    expect(field('sequence')!.closest('.v-expansion-panel')).toBeNull()
    for (const [index, key] of ['poolopts', 'nonat'].entries()) {
      expect(field(key)!.closest('.v-expansion-panel'), key).toBe(panels[index])
    }
  })

  it('opens a panel for each of its fields that has to be corrected', async () => {
    await openDrawer('r1')
    await expectListedFields(useSourceNatStore().editor, 'firewall-source-nat', 5)
  })

  it('saves the rule and leaves it to apply', async () => {
    const { apply } = await openDrawer('r1')
    await typeInto(field('description'), 'Web traffic')
    await verified()
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(calls()).toEqual([
      [
        '/firewall/source_nat/set_rule/{uuid}',
        {
          rule: expect.objectContaining({
            interface: 'wan',
            ipprotocol: 'inet',
            protocol: 'TCP',
            source_net: 'lan',
            destination_port: 'https',
            target: '',
            staticnatport: '1',
            'endpoint-independent': '1',
            nonat: '0',
            description: 'Web traffic',
          }),
        },
        { uuid: 'r1' },
      ],
    ])
    expect(apply.pending).toBe(true)
  })
})
