import { isSelect } from '@/tests/select'
import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import type { Component } from 'vue'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import SchedulesView from '../views/SchedulesView.vue'
import NormalizationView from '../views/NormalizationView.vue'
import AdvancedView from '../views/AdvancedView.vue'
import ScheduleDetail from '../components/ScheduleDetail.vue'
import ScrubRuleDetail from '../components/ScrubRuleDetail.vue'
import { sampleScrubRules, sampleSchedules } from '../mock'

// Upstream serves Firewall › Settings from legacy pages without an API: every
// tab and drawer is static, as the settings tabs without an API are.

enableAutoUnmount(afterEach)

type Kind = 'text' | 'select' | 'multi' | 'check'
interface Card {
  title: string
  fields?: [kind: Kind, label: string][]
  actions?: string[]
}

interface Static {
  name: string
  view: Component
  cards: Card[]
  /** The tab's Save, below its cards. */
  save?: true
  /** A list of sample rows: how many. */
  rows?: number
}

const tabs: Static[] = [
  { name: 'Schedules', view: SchedulesView, cards: [], rows: sampleSchedules.length },
  {
    name: 'New schedule',
    view: ScheduleDetail,
    cards: [
      {
        title: 'Schedule information',
        fields: [
          ['text', 'Name'],
          ['text', 'Description'],
          ['select', 'Month'],
          ['multi', 'Days'],
          ['text', 'Start time'],
          ['text', 'Stop time'],
          ['text', 'Time range description'],
        ],
        actions: ['Add time', 'Clear selection'],
      },
      { title: 'Schedule repeat' },
    ],
  },
  {
    name: 'Normalization',
    view: NormalizationView,
    cards: [
      {
        title: 'General settings',
        fields: [
          ['check', 'Disable interface scrub'],
          ['check', 'IP Do-Not-Fragment'],
          ['check', 'IP random ID'],
        ],
        actions: ['Save'],
      },
    ],
    rows: sampleScrubRules.length,
  },
  {
    name: 'New scrub rule',
    view: ScrubRuleDetail,
    cards: [
      {
        title: 'Scrub rule',
        fields: [
          ['check', 'Disabled'],
          ['multi', 'Interface'],
          ['select', 'Direction'],
          ['select', 'Protocol'],
          ['check', 'Invert source'],
          ['select', 'Source'],
          ['text', 'Source port'],
          ['check', 'Invert destination'],
          ['select', 'Destination'],
          ['text', 'Destination port'],
          ['text', 'Description'],
        ],
      },
      {
        title: 'Normalizations',
        fields: [
          ['check', 'No scrub (NOT)'],
          ['text', 'Max MSS'],
          ['select', 'TOS / DSCP'],
          ['text', 'Minimum TTL'],
          ['check', 'Do not fragment'],
          ['check', 'Random ID'],
        ],
      },
    ],
  },
  {
    name: 'Advanced',
    view: AdvancedView,
    save: true,
    cards: [
      {
        title: 'Network Address Translation',
        fields: [
          ['check', 'Reflection for destination NAT'],
          ['check', 'Reflection for 1:1'],
          ['check', 'Automatic source NAT for reflection'],
        ],
      },
      { title: 'Bogon networks', fields: [['select', 'Update frequency']] },
      { title: 'Gateway monitoring', fields: [['check', 'Skip rules']] },
      {
        title: 'Multi-WAN',
        fields: [
          ['check', 'Sticky connections'],
          ['text', 'Source tracking timeout'],
          ['check', 'Shared forwarding'],
          ['check', 'Disable force gateway'],
        ],
      },
      { title: 'Schedules', fields: [['check', 'Schedule states']] },
      {
        title: 'Logging',
        fields: [
          ['check', 'Default block'],
          ['check', 'Default pass'],
          ['check', 'Source NAT'],
          ['check', 'Bogon networks'],
          ['check', 'Private networks'],
        ],
      },
      {
        title: 'Miscellaneous',
        fields: [
          ['check', 'Keep counters'],
          ['select', 'Debug'],
          ['select', 'Firewall optimization'],
          ['check', 'Bind states to interface'],
          ['check', 'Disable firewall'],
          ['text', 'Adaptive timeouts start'],
          ['text', 'Adaptive timeouts end'],
          ['text', 'Firewall maximum states'],
          ['text', 'Firewall maximum fragments'],
          ['text', 'Firewall maximum table entries'],
          ['check', 'Static route filtering'],
          ['check', 'Disable reply-to'],
          ['check', 'Disable anti-lockout'],
          ['check', 'Disable RFC4890 requirement rules'],
          ['check', 'Disable port 0 block'],
          ['check', 'Disable sshlockout'],
          ['check', 'Disable rate limit rule'],
          ['text', 'Aliases resolve interval'],
          ['check', 'Check certificate of aliases URLs'],
        ],
      },
      {
        title: 'Anti DDOS',
        fields: [
          ['select', 'Enable syncookies'],
          ['text', 'State table usage start (%)'],
          ['text', 'State table usage end (%)'],
        ],
      },
    ],
  },
]

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
})

/** The tab, or the drawer (teleported): read from the document. */
async function mountStatic(view: Component) {
  await router.push('/firewall/settings')
  mount(view, { attachTo: document.body, global: { plugins: [createPinia(), router] } })
  await flushPromises()
  return document.body
}

const textOf = (element: Element | null | undefined) => element?.textContent?.trim()
const all = <E extends Element = HTMLElement>(root: Element, selector: string) => [
  ...root.querySelectorAll<E>(selector),
]

/** A field's control: a multiple choice is a fieldset inside the card, its options inputs in it. */
type Control = HTMLInputElement | HTMLFieldSetElement
const controlsOf = (card: Element) =>
  all<Control>(card, 'input:not([type=hidden]), fieldset').filter(
    (control) => control.parentElement!.closest('fieldset') === card
  )
const kindOf = (control: Control): Kind => {
  if (control instanceof HTMLFieldSetElement) return 'multi'
  if (isSelect(control)) return 'select'
  return control.type === 'checkbox' ? 'check' : 'text'
}

/** Help buttons have an accessible name of their own; the others are the card's actions. */
const isAction = (button: Element) =>
  !button.hasAttribute('aria-label') && !button.closest('fieldset:not(.settings-card)')

const readCard = (card: Element): Required<Card> => ({
  title: textOf(card.querySelector(':scope > h2')) ?? '',
  fields: controlsOf(card).map((control) => [
    kindOf(control),
    textOf(
      control instanceof HTMLFieldSetElement ? control.querySelector('legend') : control.labels?.[0]
    ) ?? '',
  ]),
  actions: all(card, 'button')
    .filter(isAction)
    .map((b) => textOf(b) ?? ''),
})

const cardsOf = (root: Element) => all(root, 'fieldset.settings-card')

describe.each(tabs)('$name', ({ view, cards, save, rows }) => {
  it('shows the cards and fields of upstream', async () => {
    const root = await mountStatic(view)
    expect(cardsOf(root).map(readCard)).toEqual(
      cards.map((card) => ({ fields: [], actions: [], ...card }))
    )
  })

  it('has every field and card button disabled', async () => {
    const root = await mountStatic(view)
    const controls = cardsOf(root).flatMap((card) => all(card, 'input, button'))
    const saves = all(root, 'button').filter((b) => textOf(b) === 'Save')
    expect([...controls, ...saves].filter((c) => !c.matches(':disabled'))).toEqual([])
  })

  it('shows no values', async () => {
    const root = await mountStatic(view)
    const inputs = cardsOf(root).flatMap((card) => all<HTMLInputElement>(card, 'input'))
    const texts = inputs.filter((i) => i.type !== 'checkbox' && !isSelect(i))
    expect(texts.map((i) => i.value + i.placeholder).join('')).toBe('')
    expect(inputs.some((i) => i.checked)).toBe(false)
    const selects = inputs.filter((i) => isSelect(i))
    for (const select of selects) {
      expect(textOf(select.closest('.v-field')?.querySelector('.v-select__selection'))).toBeFalsy()
    }
  })

  it('says once that there is no API, and describes every card and button with it', async () => {
    const root = await mountStatic(view)
    const notices = all(root, '[role=note].v-alert').filter((n) =>
      n.textContent?.includes('OPNsense has no API for this page yet')
    )
    expect(notices).toHaveLength(1)
    const actions = cardsOf(root).flatMap((card) => all(card, 'button').filter(isAction))
    const saves = save ? all(root, 'button').filter((b) => textOf(b) === 'Save') : []
    for (const element of [...cardsOf(root), ...actions, ...saves]) {
      expect(element.getAttribute('aria-describedby')?.split(' ')).toContain(notices[0]!.id)
    }
  })

  it(save ? 'has one Save, which is disabled' : 'has no Save below its cards', async () => {
    const root = await mountStatic(view)
    const tabSaves = all(root, 'button')
      .filter((b) => textOf(b) === 'Save')
      .filter((b) => !b.closest('fieldset.settings-card'))
    expect(tabSaves.map((b) => b.matches(':disabled'))).toEqual(save ? [true] : [])
  })

  it(cards.length ? 'ties the help of each field to it' : 'has no fields', async () => {
    const root = await mountStatic(view)
    const tips = all(root, '.help-tip')
    expect(tips.length > 0).toBe(cards.some((card) => card.fields?.length))
    for (const tip of tips) {
      const row = tip.closest('.mb-3, fieldset')!
      const field = row.matches('fieldset') ? row : row.querySelector('input, select')!
      const help = document.getElementById(field.getAttribute('aria-describedby') ?? '')
      // A missing catalog entry would render its key.
      expect(textOf(help)).toMatch(/^[A-Z].* /s)
    }
  })

  it(
    rows ? 'lists sample rows, says they are samples, and opens nothing' : 'lists no rows',
    async () => {
      const root = await mountStatic(view)
      const bodyRows = all(root, 'tbody tr').filter((row) => row.querySelector('th, td'))
      expect(bodyRows.filter((row) => !row.textContent?.includes('No time ranges'))).toHaveLength(
        rows ?? 0
      )
      expect(all(root, 'tbody a')).toEqual([])
      expect(root.textContent?.includes('These rows are samples')).toBe(!!rows)
    }
  )
})

it.each([
  ['Schedules', SchedulesView, '/firewall/settings/schedules/create', 'Add schedule'],
  ['Normalization', NormalizationView, '/firewall/settings/normalization/create', 'Add rule'],
])('%s: Add opens the empty form', async (_, view, path, label) => {
  const root = await mountStatic(view)
  const add = all(root, 'a').find((a) => textOf(a) === label)
  expect(add?.getAttribute('href')).toBe(path)
})

it('drawers can be closed: their own buttons stay enabled', async () => {
  const root = await mountStatic(ScheduleDetail)
  const close = all(root, 'button').find((b) => textOf(b) === 'Close')
  expect(close?.matches(':disabled')).toBe(false)
})

it('gives every control of a tab or drawer its own id', async () => {
  for (const { name, view } of tabs) {
    const wrapper = mount(view, {
      attachTo: document.body,
      global: { plugins: [createPinia(), router] },
    })
    await flushPromises()
    const ids = all(document.body, '[id]').map((e) => e.id)
    expect(new Set(ids).size, name).toBe(ids.length)
    wrapper.unmount()
  }
})
