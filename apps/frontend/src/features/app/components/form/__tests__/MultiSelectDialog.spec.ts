import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h } from 'vue'
import { VForm } from 'vuetify/components'
import type { Option } from '@shared/zod/common.dto'
import MultiSelectField from '../MultiSelectField.vue'

const options: Option[] = [
  { value: 'all', label: 'All pages' },
  { value: 'arp', label: 'Diagnostics: ARP Table' },
  { value: 'live', label: 'Diagnostics: Logs: Firewall: Live View' },
  { value: 'ping', label: 'Diagnostics: Ping' },
  { value: 'alias', label: 'Firewall: Aliases' },
  { value: 'nat', label: 'Firewall: NAT' },
]
const groupOf = ({ label }: Option) => (label.includes(':') ? label.split(':')[0] : undefined)

let wrapper: VueWrapper

function mountField(modelValue: string[] = [], props: Record<string, unknown> = {}) {
  wrapper = mount(MultiSelectField, {
    props: {
      id: 'priv',
      label: 'Privileges',
      options,
      groupOf,
      modelValue,
      'onUpdate:modelValue': (value: string[]) => wrapper.setProps({ modelValue: value }),
      ...props,
    },
    attachTo: document.body,
  })
}

afterEach(() => {
  wrapper.unmount()
  document.body.innerHTML = ''
})

const updates = () => wrapper.emitted('update:modelValue') ?? []
const edit = () => document.getElementById('priv-toggle') as HTMLButtonElement
/** The number selected, then a chip for each group or entry. */
const lines = () => {
  const [count, chips] = document.getElementById('priv-selection')!.children
  return [count, ...(chips?.children ?? [])].map((el) =>
    el?.textContent?.replace(/\s+/g, ' ').trim()
  )
}
const dialog = () => document.querySelector<HTMLElement>('.v-dialog .v-card')
const isShown = () => !!document.querySelector('.v-overlay--active.v-dialog')
const status = () => dialog()!.querySelector('[role=status]')!.textContent!.trim()
const search = () => dialog()!.querySelector<HTMLInputElement>('input[type=search]')!

/** The items that are not in a closed group. */
const items = () =>
  [...dialog()!.querySelectorAll<HTMLElement>('[role=treeitem]')].filter((el) => {
    const group = el.closest<HTMLElement>('.v-list-group__items')
    return !group || group.style.display !== 'none'
  })
const titleOf = (el: Element) => el.querySelector('.v-list-item-title')!.textContent!.trim()
const titles = () => items().map(titleOf)
const item = (title: string) => items().find((el) => titleOf(el) === title)!
const count = (title: string) => item(title).querySelector('.v-list-item__append')!.textContent
const box = (title: string) => item(title).querySelector<HTMLInputElement>('input')!
const state = (title: string) =>
  box(title).indeterminate ? 'partial' : box(title).checked ? 'on' : 'off'

async function press(el: HTMLElement, key: string) {
  el.focus()
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  await flushPromises()
}
async function click(el: HTMLElement) {
  el.click()
  await flushPromises()
}
async function openDialog() {
  edit().focus()
  await vi.waitFor(async () => {
    // Vuetify ignores a click within 50 ms of closing.
    if (!isShown()) await click(edit())
    expect(isShown()).toBe(true)
  })
}
const button = (name: string) =>
  [...dialog()!.querySelectorAll('button')].find(
    (b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === name
  )!
async function find(text: string) {
  search().value = text
  search().dispatchEvent(new Event('input'))
  await flushPromises()
}
const toggleSelectedOnly = () => click(dialog()!.querySelector<HTMLElement>('.v-switch input')!)
async function apply() {
  await click(button('Apply'))
  return updates().slice(-1)[0]?.[0]
}

describe('MultiSelectField with groups, closed', () => {
  it('shows how many are selected, and in which groups', async () => {
    mountField(['nat', 'arp', 'ping', 'all'])
    expect(lines()).toEqual(['4 selected', 'All pages', 'Diagnostics 2', 'Firewall 1'])
    await wrapper.setProps({ modelValue: [] })
    expect(lines()).toEqual(['Nothing selected'])
  })

  it('names the button with the label, and describes it with the selection', () => {
    mountField(['arp'], { error: 'Bad privilege.' })
    const textOf = (ids: string | null) =>
      ids?.split(' ').map((id) => document.getElementById(id)?.textContent?.trim())
    expect(textOf(edit().getAttribute('aria-labelledby'))).toEqual(['Edit', 'Privileges'])
    const description = textOf(edit().getAttribute('aria-describedby'))!
    expect(description[0]).toContain('Diagnostics 1')
    expect(description[1]).toBe('Bad privilege.')
    expect(edit().getAttribute('aria-invalid')).toBe('true')
  })

  it('names every entry while disabled', () => {
    mountField(['arp', 'gone'], { disabled: true })
    expect(lines()).toEqual(['2 selected', 'Diagnostics: ARP Table', 'gone'])
    expect(edit().matches(':disabled')).toBe(true)
  })

  it('cannot be edited while the form is saved', () => {
    wrapper = mount(VForm, {
      props: { readonly: true },
      slots: {
        default: () =>
          h(MultiSelectField, {
            id: 'priv',
            label: 'Privileges',
            options,
            groupOf,
            modelValue: ['arp'],
          }),
      },
      attachTo: document.body,
    })
    expect(edit().matches(':disabled')).toBe(true)
    expect(lines()).toEqual(['1 selected', 'Diagnostics 1'])
  })

  it('says that there are no options', () => {
    mountField([], { options: [] })
    expect(edit()).toBeNull()
    expect(wrapper.text()).toContain('Nothing to choose from.')
  })
})

describe('MultiSelectField with groups, in its dialog', () => {
  it('lists closed groups with their counts and states', async () => {
    mountField(['arp', 'alias', 'nat'])
    await openDialog()
    expect(titles()).toEqual(['All pages', 'Diagnostics', 'Firewall'])
    expect([count('Diagnostics'), count('Firewall')]).toEqual(['1 / 3', '2 / 2'])
    expect(['All pages', 'Diagnostics', 'Firewall'].map(state)).toEqual(['off', 'partial', 'on'])
    await click(item('Diagnostics'))
    expect(titles().slice(1, 5)).toEqual([
      'Diagnostics',
      'ARP Table',
      'Logs: Firewall: Live View',
      'Ping',
    ])
    expect(['ARP Table', 'Ping'].map(state)).toEqual(['on', 'off'])
  })

  it('keeps the search and its result out of the part that scrolls', async () => {
    mountField()
    await openDialog()
    const scrolls = dialog()!.querySelector('[role=tree]')!.closest('.v-card-text')!
    expect(scrolls.contains(search())).toBe(false)
    expect(scrolls.querySelector('[role=status]')).toBeNull()
  })

  it('selects and clears a group that was never open', async () => {
    mountField(['all'])
    await openDialog()
    await click(box('Diagnostics'))
    expect(count('Diagnostics')).toBe('3 / 3')
    expect(await apply()).toEqual(['all', 'arp', 'live', 'ping'])
    await openDialog()
    await click(box('Diagnostics'))
    expect(await apply()).toEqual(['all'])
  })

  it('searches the full names, and opens the groups with matches', async () => {
    mountField()
    await openDialog()
    await find(' FIREWALL ')
    expect(titles()).toEqual([
      'Diagnostics',
      'Logs: Firewall: Live View',
      'Firewall',
      'Aliases',
      'NAT',
    ])
    expect(status()).toBe('3 options match.')
    await find('nothing')
    expect(items()).toEqual([])
    expect(status()).toBe('No options match.')
    await find('')
    expect(titles()).toEqual(['All pages', 'Diagnostics', 'Firewall'])
    expect(status()).toBe('')
  })

  it('opens the groups with matches also when Selected only is switched off', async () => {
    mountField(['arp'])
    await openDialog()
    await toggleSelectedOnly()
    await find('firewall')
    expect(items()).toEqual([])
    await toggleSelectedOnly()
    expect(titles()).toContain('Aliases')
  })

  it('changes only the visible entries of a group', async () => {
    mountField(['arp'])
    await openDialog()
    await find('firewall')
    // Of the visible ones none is selected; the count is of the whole group.
    expect(state('Diagnostics')).toBe('off')
    expect(count('Diagnostics')).toBe('1 / 3')
    await click(box('Diagnostics'))
    expect(state('Diagnostics')).toBe('on')
    expect(count('Diagnostics')).toBe('2 / 3')
    await find('')
    expect(state('Diagnostics')).toBe('partial')
    await find('firewall')
    await click(box('Diagnostics'))
    await find('')
    expect(await apply()).toEqual(['arp'])
  })

  it('shows only what is selected, and keeps a row that is deselected', async () => {
    mountField(['arp', 'ping'])
    await openDialog()
    await toggleSelectedOnly()
    expect(titles()).toEqual(['Diagnostics'])
    await click(item('Diagnostics'))
    await click(item('Ping'))
    expect(titles()).toEqual(['Diagnostics', 'ARP Table', 'Ping'])
    expect(['Diagnostics', 'ARP Table', 'Ping'].map(state)).toEqual(['partial', 'on', 'off'])
    await toggleSelectedOnly()
    await toggleSelectedOnly()
    expect(titles()).toEqual(['Diagnostics', 'ARP Table'])
  })

  it('says so when only the selected are shown and there are none', async () => {
    mountField()
    await openDialog()
    await toggleSelectedOnly()
    expect(items()).toEqual([])
    expect(status()).toBe('Nothing selected')
  })

  it('keeps selected values that are not offered, on their own', async () => {
    mountField(['Old: gone', 'arp'])
    expect(lines()).toEqual(['2 selected', 'Diagnostics 1', 'Old: gone'])
    await openDialog()
    expect(titles()).toEqual(['All pages', 'Diagnostics', 'Firewall', 'Old: gone'])
    await click(item('Old: gone'))
    expect(state('Old: gone')).toBe('off')
    await click(item('Old: gone'))
    await click(item('All pages'))
    expect([...((await apply()) as string[])].sort()).toEqual(['Old: gone', 'all', 'arp'])
  })

  it('discards the changes with Cancel, Close and Escape', async () => {
    mountField(['arp'])
    const discards = [
      () => click(button('Cancel')),
      () => click(button('Close')),
      () => press(search(), 'Escape'),
    ]
    for (const discard of discards) {
      await openDialog()
      expect(state('All pages')).toBe('off')
      await click(item('All pages'))
      await find('ping')
      await discard()
      await vi.waitFor(() => expect(isShown()).toBe(false))
    }
    expect(updates()).toEqual([])
    await openDialog()
    expect(search().value).toBe('')
  })

  it('keeps Escape from the drawer while it opens, wherever the focus is', async () => {
    mountField()
    const escapeFrom = (el: Element) => {
      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      el.dispatchEvent(event)
      return event.defaultPrevented
    }
    // Closed, Escape belongs to the drawer.
    expect(escapeFrom(edit())).toBe(false)
    // Safari does not focus a button that is clicked.
    for (const focused of [edit(), document.body]) {
      await openDialog()
      expect(escapeFrom(focused)).toBe(true)
      await vi.waitFor(() => expect(isShown()).toBe(false))
    }
  })

  it('works with the keyboard', async () => {
    mountField()
    await openDialog()
    await press(item('Diagnostics'), 'ArrowRight')
    expect(titles()).toContain('Ping')
    await press(item('Diagnostics'), ' ')
    expect(count('Diagnostics')).toBe('3 / 3')
    await press(item('Ping'), ' ')
    expect(state('Diagnostics')).toBe('partial')
    expect(await apply()).toEqual(['arp', 'live'])
    await vi.waitFor(() => expect(document.activeElement).toBe(edit()))
  })
})
