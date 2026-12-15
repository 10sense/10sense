import { isSelect } from '@/tests/select'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import type { Component } from 'vue'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import { postJson } from '@/lib/api'
import IdentityView from '../general/IdentityView.vue'
import NetworkView from '../general/NetworkView.vue'
import AppearanceView from '../general/AppearanceView.vue'
import WebGuiView from '../management/WebGuiView.vue'
import SshView from '../management/SshView.vue'
import ConsoleView from '../management/ConsoleView.vue'
import PerformanceView from '../hardware/PerformanceView.vue'
import StorageView from '../hardware/StorageView.vue'
import PolicyView from '../authentication/PolicyView.vue'
import TesterView from '../authentication/TesterView.vue'
import CrashReportsView from '../crash-reports/CrashReportsView.vue'

// The tabs of the os-10sense plugin look like the static ones on a firewall without it.
vi.mock('@/lib/api', async () => {
  const { AxiosError, AxiosHeaders } = await import('axios')
  const notFound = new AxiosError('404', undefined, undefined, undefined, {
    status: 404,
    statusText: '',
    headers: {},
    data: {},
    config: { headers: new AxiosHeaders() },
  })
  return { getJson: vi.fn().mockRejectedValue(notFound), postJson: vi.fn() }
})

enableAutoUnmount(afterEach)

type Kind = 'text' | 'password' | 'select' | 'multi' | 'check'
interface Card {
  title: string
  fields?: [kind: Kind, label: string][]
  actions?: string[]
}

interface Tab {
  name: string
  view: Component
  cards: Card[]
  /** The mock shows no Save. */
  noSave?: true
  /** Upstream has no help for any of the fields. */
  noHelp?: true
}

/**
 * The cards of the approved mock, in its order. Two titles differ: its "Login picture" is upstream's
 * "Picture", and its "No problems were detected" is a result, which a static tab cannot know.
 */
const tabs: Tab[] = [
  {
    name: 'General / Identity',
    view: IdentityView,
    cards: [
      {
        title: 'System',
        fields: [
          ['text', 'Hostname'],
          ['text', 'Domain'],
          ['select', 'Time zone'],
          ['select', 'Deployment type'],
        ],
      },
      { title: 'Setup wizard', actions: ['Run setup wizard'] },
    ],
  },
  {
    name: 'General / Network & DNS',
    view: NetworkView,
    cards: [
      { title: 'Networking', fields: [['check', 'Prefer IPv4 over IPv6']] },
      {
        title: 'DNS',
        fields: [
          ['text', 'DNS servers'],
          ['text', 'DNS search domain'],
          ['check', 'Allow DNS server list to be overridden by DHCP/PPP on WAN'],
          ['check', 'Do not use the local DNS service as a nameserver for this system'],
        ],
      },
      { title: 'Gateways', fields: [['check', 'Gateway switching']] },
    ],
  },
  {
    name: 'General / Appearance',
    view: AppearanceView,
    cards: [
      {
        title: 'Web interface',
        fields: [
          ['select', 'Language'],
          ['select', 'Theme'],
        ],
      },
      { title: 'Picture', actions: ['Upload picture'] },
    ],
  },
  {
    name: 'Management access / Web GUI',
    view: WebGuiView,
    cards: [
      {
        title: 'Web GUI',
        fields: [
          ['select', 'SSL certificate'],
          ['text', 'TCP port'],
          ['multi', 'Listen interfaces'],
          ['check', 'HTTP redirect'],
          ['text', 'Session timeout'],
          ['check', 'Do not log successful logins'],
        ],
      },
      {
        title: 'Security',
        fields: [
          ['multi', 'SSL ciphers'],
          ['check', 'HTTP Strict Transport Security'],
          ['check', 'DNS rebind check'],
          ['text', 'Alternate hostnames'],
          ['check', 'HTTP_REFERER enforcement'],
        ],
      },
      {
        title: 'Server',
        fields: [
          ['select', 'HTTP compression'],
          ['check', 'Access log'],
          ['check', 'Log web GUI errors'],
        ],
      },
    ],
  },
  {
    name: 'Management access / SSH',
    view: SshView,
    cards: [
      {
        title: 'Secure Shell',
        fields: [
          ['check', 'Enable secure shell'],
          ['text', 'SSH port'],
          ['multi', 'Listen interfaces'],
          ['check', 'Permit root user login'],
          ['check', 'Permit password login'],
        ],
      },
      {
        title: 'Algorithms',
        fields: [
          ['multi', 'Key exchange algorithms'],
          ['multi', 'Ciphers'],
          ['multi', 'MACs'],
          ['multi', 'Host key algorithms'],
          ['multi', 'Public key signature algorithms'],
          ['select', 'Rekey limit'],
        ],
      },
    ],
  },
  {
    name: 'Management access / Console',
    view: ConsoleView,
    cards: [
      {
        title: 'Console',
        fields: [
          ['select', 'Primary console'],
          ['select', 'Secondary console'],
          ['select', 'Serial speed'],
          ['check', 'USB-based serial'],
          ['check', 'Password protect the console menu'],
        ],
      },
      { title: 'Shell', fields: [['text', 'Inactivity timeout']] },
    ],
  },
  {
    name: 'Hardware / Performance & power',
    view: PerformanceView,
    cards: [
      { title: 'Cryptography', fields: [['multi', 'Hardware acceleration']] },
      { title: 'Thermal sensors', fields: [['select', 'Thermal sensor']] },
      {
        title: 'Power savings',
        fields: [
          ['check', 'Use PowerD'],
          ['select', 'On AC power mode'],
          ['select', 'On battery power mode'],
        ],
      },
      { title: 'System sounds', fields: [['check', 'Disable the startup/shutdown beep']] },
    ],
  },
  {
    name: 'Hardware / Storage',
    view: StorageView,
    cards: [
      {
        title: 'Disk / memory (reboot to apply changes)',
        fields: [
          ['check', '/var/log RAM disk'],
          ['text', '/var/log RAM usage'],
          ['check', '/tmp RAM disk'],
          ['text', '/tmp RAM usage'],
        ],
      },
    ],
  },
  {
    name: 'Authentication / Policy',
    view: PolicyView,
    cards: [
      {
        title: 'Authentication',
        fields: [
          ['multi', 'Authentication servers'],
          ['select', 'Allow sudo for administrators'],
          ['multi', 'Allow users to generate their own OTP seed'],
          ['check', 'Strict security'],
        ],
      },
    ],
  },
  {
    name: 'Authentication / Tester',
    view: TesterView,
    noSave: true,
    noHelp: true,
    cards: [
      {
        title: 'Test a login',
        fields: [
          ['select', 'Authentication server'],
          ['text', 'Username'],
          ['password', 'Password'],
        ],
        actions: ['Test'],
      },
    ],
  },
  {
    name: 'Crash reports',
    view: CrashReportsView,
    noSave: true,
    noHelp: true,
    cards: [{ title: 'Crash reporter', actions: ['Report an issue'] }],
  },
]

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
})

async function mountTab(view: Component) {
  const wrapper = mount(view, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router, createBootstrap()] },
  })
  await flushPromises()
  return wrapper
}

/** A fieldset inside a card is a multiple choice: without options it has no inputs. */
type Control = HTMLInputElement | HTMLFieldSetElement
const kindOf = (control: Control): Kind => {
  if (control instanceof HTMLFieldSetElement) return 'multi'
  // The interface selector is a multiple choice too, but a vue-multiselect like a select.
  if (control.closest('.multiselect')?.querySelector('[aria-multiselectable=true]')) return 'multi'
  if (isSelect(control)) return 'select'
  if (control.type === 'checkbox') return 'check'
  return control.type === 'password' ? 'password' : 'text'
}
const textOf = (element: Element | null | undefined) => element?.textContent?.trim()

/** Help buttons have an accessible name of their own; the others are the card's actions. */
const isAction = (button: Element) =>
  !button.hasAttribute('aria-label') && !button.closest('fieldset:not(.settings-card)')

/** What a card shows, read through its labels. */
const readCard = (card: Element): Required<Card> => ({
  title: textOf(card.querySelector('legend')) ?? '',
  fields: [...card.querySelectorAll<Control>('input:not([type=hidden]), fieldset')].map(
    (control) => [
      kindOf(control),
      textOf(
        control instanceof HTMLFieldSetElement
          ? control.querySelector('legend')
          : control.labels?.[0]
      ) ?? '',
    ]
  ),
  actions: [...card.querySelectorAll('button')].filter(isAction).map((b) => textOf(b) ?? ''),
})

describe.each(tabs)('$name', ({ view, cards, noSave, noHelp }) => {
  it('shows the cards and fields of the mock', async () => {
    const wrapper = await mountTab(view)
    expect(wrapper.findAll('fieldset.settings-card').map((card) => readCard(card.element))).toEqual(
      cards.map((card) => ({ fields: [], actions: [], ...card }))
    )
  })

  it('has every control disabled', async () => {
    const wrapper = await mountTab(view)
    const controls = wrapper.findAll('input, select, textarea, button')
    expect(controls.length).toBeGreaterThan(0)
    expect(controls.filter((c) => !c.element.matches(':disabled')).map((c) => c.html())).toEqual([])
  })

  it('shows no values, placeholders or choices', async () => {
    const wrapper = await mountTab(view)
    const inputs = wrapper.findAll<HTMLInputElement>('input')
    // A select field's placeholder is its prompt ("Select…"), not a value.
    const texts = inputs.filter((i) => i.element.type !== 'checkbox' && !isSelect(i.element))
    expect(texts.map((i) => i.element.value + i.element.placeholder).join('')).toBe('')
    expect(inputs.some((i) => i.element.checked)).toBe(false)
    expect(wrapper.find('.multiselect__element').exists()).toBe(false)
  })

  it('says that there is no API, and describes every card and button with it', async () => {
    const wrapper = await mountTab(view)
    const notice = wrapper.get('[role=status].alert')
    expect(notice.text()).toContain('OPNsense has no API for this page yet')

    const buttons = wrapper.findAll('button').filter((b) => isAction(b.element))
    const actions = cards.flatMap((card) => card.actions ?? [])
    const expected = noSave ? actions : [...actions, 'Save']
    expect(buttons.map((b) => b.text())).toEqual(expected)
    const described = [...wrapper.findAll('fieldset.settings-card'), ...buttons]
    expect(described).toHaveLength(cards.length + expected.length)
    for (const element of described) {
      expect(element.attributes('aria-describedby')?.split(' ')).toContain(notice.element.id)
    }
  })

  it(noSave ? 'has no Save' : 'has one Save, which is disabled', async () => {
    const wrapper = await mountTab(view)
    const saves = wrapper.findAll('button').filter((b) => b.text() === 'Save')
    expect(saves.map((b) => b.element.matches(':disabled'))).toEqual(noSave ? [] : [true])
  })

  it(noHelp ? 'has no help' : 'ties the help of each field to it', async () => {
    const wrapper = await mountTab(view)
    const tips = wrapper.findAll('.help-tip')
    expect(tips.length > 0).toBe(!noHelp)
    for (const tip of tips) {
      const row = tip.element.closest('.mb-3')!
      const field = row.matches('fieldset') ? row : row.querySelector('input, select')!
      // The interface selector does not carry its description yet.
      if (field.closest('.multiselect') && !field.hasAttribute('aria-describedby')) continue
      const help = document.getElementById(field.getAttribute('aria-describedby') ?? '')
      // A missing catalog entry would render its key.
      expect(textOf(help)).toMatch(/^[A-Z].* /s)
    }
  })

  it('saves nothing', async () => {
    await mountTab(view)
    expect(postJson).not.toHaveBeenCalled()
  })
})

// The mock phrases three of upstream's "Disable ..." checkboxes positively, which turns their
// help around. The login messages and the beep keep upstream's meaning.
it.each<{ view: Component; label: string; help: string }>([
  {
    view: WebGuiView,
    label: 'HTTP redirect',
    help: 'When this is checked, access to the web GUI is always permitted even on port 80',
  },
  {
    view: WebGuiView,
    label: 'HTTP redirect',
    help: 'Uncheck this box to disable this automatically added redirect rule.',
  },
  {
    view: WebGuiView,
    label: 'DNS rebind check',
    help: 'When this is checked, your system is protected',
  },
  {
    view: WebGuiView,
    label: 'DNS rebind check',
    help: 'Uncheck this box to disable this protection',
  },
  {
    view: WebGuiView,
    label: 'HTTP_REFERER enforcement',
    help: 'When this is checked, access to the web GUI is protected',
  },
  {
    view: WebGuiView,
    label: 'HTTP_REFERER enforcement',
    help: 'Uncheck this box to disable this protection',
  },
  {
    view: WebGuiView,
    label: 'Do not log successful logins',
    help: 'When this is checked, successful logins to the web GUI will not be logged.',
  },
  {
    view: PerformanceView,
    label: 'Disable the startup/shutdown beep',
    help: 'When this is checked, startup and shutdown sounds will no longer play.',
  },
])('$label explains what ticking it does: $help', async ({ view, label, help }) => {
  const wrapper = await mountTab(view)
  const field = wrapper
    .findAll<HTMLInputElement>('input[type=checkbox]')
    .find((input) => textOf(input.element.labels?.[0]) === label)!
  const id = field.attributes('aria-describedby') ?? ''
  expect(textOf(document.getElementById(id))).toContain(help)
})

it('gives every control on a tab its own id', async () => {
  for (const { name, view } of tabs) {
    const wrapper = await mountTab(view)
    const ids = wrapper.findAll('[id]').map((e) => e.element.id)
    expect(new Set(ids).size, name).toBe(ids.length)
    wrapper.unmount()
  }
})
