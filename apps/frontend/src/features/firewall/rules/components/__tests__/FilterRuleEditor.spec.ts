import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { hasUnsavedChanges } from '@/tests/unsavedChanges'
import { getJson, postJson, postSearch } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import { expectListedFields, isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { typeInto, verified } from '@/tests/saveButton'
import { useFilterRulesStore } from '../../stores/filterRules'
import FilterRuleEditor from '../FilterRuleEditor.vue'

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

const rule = (fields: Record<string, unknown> = {}) => ({
  enabled: '1',
  sequence: '100',
  categories: option([], { c1: 'Servers' }),
  nosync: '0',
  description: 'Web',
  interfacenot: '0',
  interface: option(['lan'], { lan: 'LAN', wan: 'WAN', wireguard: 'WireGuard (Group)' }),
  'received-on-not': '0',
  'received-on': option([], { lan: 'LAN', wan: 'WAN' }),
  quick: '1',
  action: option(['pass'], { pass: 'Pass', block: 'Block', reject: 'Reject' }),
  allowopts: '0',
  direction: option(['in'], { in: 'In', out: 'Out', any: 'Both' }),
  ipprotocol: option(['inet'], { inet: 'IPv4', inet6: 'IPv6', inet46: 'any' }),
  protocol: option(['TCP'], { any: 'any', TCP: 'TCP', ICMP: 'ICMP', 'IPV6-ICMP': 'IPV6-ICMP' }),
  icmptype: option([], { echoreq: 'Echo Request' }),
  icmp6type: option([], { '128': 'Echo Request' }),
  source_not: '0',
  source_net: 'lan',
  source_port: '',
  destination_not: '0',
  destination_net: 'any',
  destination_port: 'https',
  log: '0',
  statetype: option(['keep'], { keep: 'keep state', none: 'no state' }),
  gateway: option([''], { '': 'None', WAN_DHCP: 'WAN_DHCP - 10.11.70.1' }),
  tag: '',
  audit: { userdata: { note: '' } },
  ...fields,
})

let answer = rule()
beforeEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
  answer = rule()
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (String(path).endsWith('list_network_select_options'))
        return { networks: { label: 'Networks', items: { lan: 'LAN net', any: 'any' } } }
      if (String(path).endsWith('list_port_select_options'))
        return { ports: { label: 'Ports', items: { '': 'any', https: 'HTTPS (443)' } } }
      return { rule: answer }
    })
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) => (isCheck(path) ? { result: 'ok' } : { result: 'saved' }))
  vi.mocked(postSearch).mockReset().mockResolvedValue({ rows: [] })
})

/** Opens the drawer again, on the stores and route of `openDrawer`. */
let mountEditor: (id?: string) => VueWrapper

async function openDrawer(path: string, id?: string) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/firewall/rules/:view/:rest(.*)*', component: { template: '<div />' } },
      { path: '/:p(.*)*', component: { template: '<div />' } },
    ],
  })
  await router.push(path)
  mountEditor = (id) =>
    mount(FilterRuleEditor, {
      props: { id },
      attachTo: document.body,
      global: { plugins: [pinia, router] },
    })
  const wrapper = mountEditor(id)
  await flushPromises()
  return {
    apply: useFilterRulesStore().apply,
    networks: useFilterRulesStore().networks,
    dirty: () => hasUnsavedChanges(wrapper),
  }
}

const field = (name: string) =>
  document.getElementById(`firewall-rule-${name}`) as HTMLInputElement | null
const text = () => document.body.textContent ?? ''
const submit = async () => {
  await verified()
  document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}

/** The answers as before, but for `action`, which fails. */
function failing(action: string) {
  const answer = vi.mocked(getJson).getMockImplementation()!
  vi.mocked(getJson).mockImplementation(async (...args) => {
    if (String(args[0]).endsWith(action)) throw httpError(500)
    return answer(...args)
  })
  return () => vi.mocked(getJson).mockImplementation(answer)
}

describe('FilterRuleEditor', () => {
  it('shows a rule in upstream’s sections, the advanced fields in closed panels', async () => {
    await openDrawer('/firewall/rules/lan/edit/r1', 'r1')
    expect(field('enabled')!.checked).toBe(true)
    expect(field('description')!.value).toBe('Web')
    const chips = (key: string) =>
      [
        ...document
          .getElementById(`firewall-rule-${key}`)!
          .closest('.v-field')!
          .querySelectorAll('.v-chip'),
      ].map((chip) => chip.textContent!.trim())
    expect(chips('source_net')).toEqual(['LAN net'])
    expect(field('destination_port')!.value).toBe('HTTPS (443)')
    for (const title of ['Filter', 'Stateful firewall', 'Source Routing']) {
      expect(text()).toContain(title)
    }
    const panels = [...document.querySelectorAll('.v-expansion-panel')]
    expect(panels.map((panel) => [toggle(panel).textContent!.trim(), isOpen(panel)])).toEqual([
      ['Advanced', false],
      ['Advanced', false],
      ['State timeouts', false],
      ['State limits', false],
      ['Rate limiting', false],
      ['Traffic shaping', false],
      ['Advanced', false],
      ['Priority', false],
      ['Internal tagging', false],
    ])
    expect(field('sequence')!.value).toBe('100')
    expect(field('sequence')!.closest('.v-expansion-panel')).toBeNull()
  })

  it('tells how many fields of a closed panel differ from a new rule’s', async () => {
    const stored = rule({ tag: 'web' })
    const answers = vi.mocked(getJson).getMockImplementation()!
    vi.mocked(getJson).mockImplementation(async (path, ...rest) =>
      String(path).endsWith('get_rule/{uuid}') ? { rule: stored } : answers(path, ...rest)
    )
    await openDrawer('/firewall/rules/lan/edit/r1', 'r1')
    expect(toggle(panelOf(field('tag')!)).textContent).toContain('1 customized')
    expect(toggle(panelOf(field('max')!)).textContent).not.toContain('customized')
  })

  it('opens a panel for each of its fields that has to be corrected', async () => {
    await openDrawer('/firewall/rules/lan/edit/r1', 'r1')
    await expectListedFields(useFilterRulesStore().editor, 'firewall-rule', 33)
  })

  it('shows the ICMP types for their protocol only', async () => {
    answer = rule({ protocol: option(['ICMP'], { TCP: 'TCP', ICMP: 'ICMP' }) })
    await openDrawer('/firewall/rules/lan/edit/r1', 'r1')
    expect(field('icmptype')).not.toBeNull()
    expect(field('icmp6type')).toBeNull()
  })

  it('saves the rule as the firewall keeps it, and leaves it to apply', async () => {
    answer = rule({ source_net: 'lan,10.0.0.0/8' })
    const { apply } = await openDrawer('/firewall/rules/lan/edit/r1', 'r1')
    await typeInto(field('description'), 'Website')
    await submit()
    expect(calls()).toEqual([
      [
        '/firewall/filter/set_rule/{uuid}',
        {
          rule: expect.objectContaining({
            enabled: '1',
            description: 'Website',
            interface: 'lan',
            action: 'pass',
            protocol: 'TCP',
            source_net: 'lan,10.0.0.0/8',
            destination_net: 'any',
            destination_port: 'https',
            statetype: 'keep',
          }),
        },
        { uuid: 'r1' },
      ],
    ])
    expect(apply.pending).toBe(true)
  })

  it('adds a rule on the interface of the view it is added from, as it opens', async () => {
    answer = rule({ interface: option([], { lan: 'LAN', wan: 'WAN' }), description: '' })
    await openDrawer('/firewall/rules/wan/create')
    expect(text()).toContain('New rule')
    await verified()
    await submit()
    expect(calls()[0]![0]).toBe('/firewall/filter/add_rule')
    expect(calls()[0]![1]).toMatchObject({ rule: { interface: 'wan' } })
  })

  it('adds a floating rule on no interface', async () => {
    answer = rule({ interface: option([], { lan: 'LAN', wan: 'WAN' }), description: '' })
    await openDrawer('/firewall/rules/floating-rules/create')
    await typeInto(field('description'), 'Website')
    await submit()
    expect(calls()[0]![1]).toMatchObject({ rule: { interface: '' } })
  })

  it('has no edits in a new rule on an interface until the user changes something', async () => {
    answer = rule({ interface: option([], { lan: 'LAN', wan: 'WAN' }), description: '' })
    const { dirty } = await openDrawer('/firewall/rules/wan/create')
    expect(dirty()).toBe(false)
    await typeInto(field('description'), 'Web')
    expect(dirty()).toBe(true)
  })

  it('has the firewall check a new rule once on opening, with its interface', async () => {
    vi.useFakeTimers()
    onTestFinished(() => void vi.useRealTimers())
    answer = rule({ interface: option([], { lan: 'LAN', wan: 'WAN' }), description: '' })
    await openDrawer('/firewall/rules/wan/create')
    await vi.advanceTimersByTimeAsync(2000)
    const checks = vi.mocked(postJson).mock.calls.filter(([path]) => isCheck(path))
    expect(checks.map(([, body]) => body)).toEqual([
      { rule: expect.objectContaining({ interface: 'wan' }) },
    ])
  })

  it('adds a rule on no interface from a view the firewall does not offer', async () => {
    answer = rule({ interface: option([], { lan: 'LAN', wan: 'WAN' }), description: '' })
    await openDrawer('/firewall/rules/nonsense/create')
    await typeInto(field('description'), 'Website')
    await submit()
    expect(calls()[0]![1]).toMatchObject({ rule: { interface: '' } })
  })

  it('keeps the interfaces of an existing rule, whichever view it is opened from', async () => {
    await openDrawer('/firewall/rules/wan/edit/r1', 'r1')
    await typeInto(field('description'), 'Website')
    await submit()
    expect(calls()[0]![1]).toMatchObject({ rule: { interface: 'lan' } })
  })

  it.each([
    ['networks', 'list_network_select_options', 'Could not load the networks to choose from.'],
    ['ports', 'list_port_select_options', 'Could not load the ports to choose from.'],
  ])('says why in place of the form when the %s did not load', async (_, action, message) => {
    failing(action)
    await openDrawer('/firewall/rules/lan/edit/r1', 'r1')
    expect(shownErrors()).toEqual([expect.stringContaining(message)])
    expect(document.querySelector('form')).toBeNull()
    expect(text()).not.toContain('Save')
  })

  it('asks again for networks that did not load, although an earlier load had', async () => {
    const { networks } = await openDrawer('/firewall/rules/lan/edit/r1', 'r1')
    const recover = failing('list_network_select_options')
    await networks.load()
    await flushPromises()
    expect(shownErrors()).toHaveLength(1)

    recover()
    mountEditor('r1')
    await flushPromises()
    expect(networks.error).toBeNull()
    expect(shownErrors()).toEqual([])
  })
})
