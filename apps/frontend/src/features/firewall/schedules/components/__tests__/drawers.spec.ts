import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import { chosenValue, chooseValue, optionValues } from '@/tests/select'
import { isHeld, saveHint } from '@/tests/saveButton'
import { useSchedulesStore } from '../../stores/schedules'
import RangeEditor from '../RangeEditor.vue'
import ScheduleEditor from '../ScheduleEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)
beforeEach(() => {
  document.body.innerHTML = ''
})

const schedule = (n: number) => `6f0c8a52-3d1e-4b7a-9c55-0d2f4a7e1b0${n}`
const range = (n: number) => `a1d3c7f0-52b8-4e64-8f19-7c0b9e2d4a${n}`

async function open(drawer: Component, props: Record<string, string>) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/firewall/schedules')
  // The list under the drawer loads it.
  await useSchedulesStore().list.load()
  mount(drawer, { props, attachTo: document.body, global: { plugins: [pinia, router] } })
  await flushPromises()
}

const drawer = () => document.querySelector('.route-drawer')!
const text = () => drawer().textContent!.replace(/\s+/g, ' ')
const button = (label: string) =>
  [...drawer().querySelectorAll('button')].find((b) => b.textContent?.trim() === label)
const field = (name: string) => document.querySelector(`#firewall-schedule-range-${name}`)
const radio = (value: string) =>
  drawer().querySelector<HTMLInputElement>(`input[type="radio"][value="${value}"]`)!
const checked = () =>
  [...drawer().querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].filter(
    (box) => box.checked
  ).length
const chips = () =>
  [...drawer().querySelectorAll('.v-chip')].map((chip) => chip.textContent?.trim())

function expectSample() {
  expect(text()).toContain('Sample data.')
  expect(isHeld()).toBe(true)
  expect(saveHint()).toBe('Sample data cannot be saved.')
  for (const request of [getJson, postJson, postSearch]) expect(request).not.toHaveBeenCalled()
}

describe('ScheduleEditor', () => {
  it('shows a schedule: its name as text, and links to its time ranges', async () => {
    await open(ScheduleEditor, { id: schedule(2) })
    expect(drawer().querySelector('dd')?.textContent).toBe('maintenance')
    expect(document.querySelector('#firewall-schedule-name')).toBeNull()
    const links = [...drawer().querySelectorAll('a')].map((a) => a.getAttribute('href'))
    const ranges = `/firewall/schedules/${schedule(2)}/ranges`
    expect(links).toEqual([
      `${ranges}/edit/${range(21)}`,
      `${ranges}/edit/${range(22)}`,
      `${ranges}/create`,
    ])
    expect(button('Remove schedule')!.disabled).toBe(true)
    expectSample()
  })

  it('takes the name of a new one, whose time ranges come later', async () => {
    await open(ScheduleEditor, {})
    const name = document.querySelector<HTMLInputElement>('#firewall-schedule-name')!
    for (const [value, invalid] of [
      ['LAN', true],
      ['two words', true],
      ['lan_night', false],
    ] as const) {
      name.value = value
      name.dispatchEvent(new Event('input'))
      await flushPromises()
      expect(name.getAttribute('aria-invalid')).toBe(invalid ? 'true' : null)
    }
    expect(text()).toContain('Save the schedule first')
    expectSample()
  })
})

describe('RangeEditor', () => {
  it('shows the days of a weekly range, not the dates', async () => {
    await open(RangeEditor, { schedule: schedule(1), id: range(11) })
    expect(drawer().querySelector('dd')?.textContent).toBe('office_hours')
    expect(radio('weekly').checked).toBe(true)
    expect(checked()).toBe(5)
    expect(field('dates')).toBeNull()
    expectSample()
  })

  it('shows the dates of a yearly range in a calendar without a year', async () => {
    await open(RangeEditor, { schedule: schedule(3), id: range(31) })
    expect(radio('yearly').checked).toBe(true)
    expect(field('position')).toBeNull()
    expect(chips()).toEqual(['Jan 1', 'Dec 25', 'Dec 26'])
    expect(text()).not.toContain('2000')
    const days = [...drawer().querySelectorAll('.v-date-picker-month button')]
    expect(days).toHaveLength(31)
    expect(days[0]!.getAttribute('aria-label')).toBe('Jan 1')
    expect(days.map((day) => day.getAttribute('aria-pressed')).indexOf('true')).toBe(0)
    ;(days[4] as HTMLButtonElement).click()
    await flushPromises()
    expect(chips()).toEqual(['Jan 1', 'Jan 5', 'Dec 25', 'Dec 26'])
  })

  it('stays in the month when its last date goes, and in the year on the keyboard', async () => {
    await open(RangeEditor, { schedule: schedule(3), id: range(31) })
    const days = () => [
      ...drawer().querySelectorAll<HTMLButtonElement>('.v-date-picker-month button'),
    ]
    // By label: jsdom ends no transition, so the month before is still there.
    const day = (label: string) => days().find((el) => el.getAttribute('aria-label') === label)!
    const month = () => drawer().querySelector('.v-date-picker-controls')?.textContent?.trim()
    const press = async (label: string, key: string) => {
      day(label).focus()
      day(label).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      await flushPromises()
    }
    const click = async (label: string) => {
      day(label).click()
      await flushPromises()
    }
    expect(month()).toBe('January')
    await press('Jan 1', 'ArrowLeft')
    expect(month()).toBe('December')
    expect(document.activeElement).toBe(day('Dec 31'))

    await click('Dec 26')
    await click('Dec 25')
    expect(chips()).toEqual(['Jan 1'])
    expect(month()).toBe('December')

    // Without dates, Escape goes to today, whose year the calendar must not take.
    drawer().querySelector<HTMLButtonElement>('.v-chip__close')!.click()
    await flushPromises()
    expect(chips()).toEqual([])
    await press('Dec 25', 'Escape')
    expect(days().some((el) => el.disabled)).toBe(false)
  })

  it('clears the days or dates that the range no longer repeats on', async () => {
    await open(RangeEditor, { schedule: schedule(1), id: range(11) })
    radio('yearly').click()
    await flushPromises()
    expect(field('position')).toBeNull()
    expect(chips()).toEqual([])
    radio('weekly').click()
    await flushPromises()
    expect(field('dates')).toBeNull()
    expect(checked()).toBe(0)
  })

  it('offers only times to stop at after the start, and asks for another when it is not', async () => {
    await open(RangeEditor, { schedule: schedule(1), id: range(11) })
    expect(optionValues(field('stop_time'))[0]).toBe('08:15')
    await chooseValue(field('start_time'), '17:00')
    expect(chosenValue(field('stop_time'))).toBe('18:00')
    await chooseValue(field('start_time'), '18:00')
    expect(chosenValue(field('stop_time')) || null).toBeNull()
    expect(optionValues(field('stop_time'))[0]).toBe('18:15')
    expect(optionValues(field('start_time')).at(-1)).toBe('23:45')
  })
})
