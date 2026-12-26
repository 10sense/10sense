import { choose as chooseOption, chosenLabel } from '@/tests/select'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import searchFixture from '@/tests/fixtures/settings/cron-settings-search_jobs.handmade.json'
import itemFixture from '@/tests/fixtures/settings/cron-settings-get_job.handmade.json'
import { INVALID_HINT, isHeld, saveHint, verified } from '@/tests/saveButton'
import { useJobsStore } from '../../stores/jobs'
import JobEditor from '../JobEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const list = '/settings/scheduled-tasks'
const [nightlyId, idsId, renewId] = searchFixture.rows.map(({ uuid }) => uuid)
const item = (changes: object) => ({ job: { ...itemFixture.job, ...changes } })
const noneSelected = Object.fromEntries(
  Object.entries(itemFixture.job.command).map(([key, option]) => [key, { ...option, selected: 0 }])
)
const texts = ['description', 'minutes', 'hours', 'days', 'months', 'weekdays', 'parameters']

const isCheck = (path: unknown) => String(path).startsWith('/tensense/model/')
/** The requests that save or remove; the live checks post too. */
const calls = () => vi.mocked(postJson).mock.calls.filter(([path]) => !isCheck(path))
/** The live checks. */
const checks = () => vi.mocked(postJson).mock.calls.filter(([path]) => isCheck(path))

beforeEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
  vi.mocked(getJson).mockReset().mockResolvedValue(itemFixture)
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) => (isCheck(path) ? { result: 'ok' } : { result: 'saved' }))
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
})

async function openDrawer(id?: string) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(id ? `${list}/edit/${id}` : `${list}/create`)
  mount(JobEditor, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return { path: () => router.currentRoute.value.path, apply: useJobsStore().apply }
}

const $ = <E extends Element = HTMLElement>(selector: string) =>
  document.body.querySelector<E>(selector)
const all = (selector: string) => [...document.body.querySelectorAll<HTMLElement>(selector)]
const text = (el: Element | null | undefined) => el?.textContent?.trim()
const button = (name: string) => all('button').find((b) => text(b) === name)
const field = (name: string) => $<HTMLInputElement>(`#job-${name}`)!
const command = () => $<HTMLInputElement>('#job-command')!
const chosen = () => chosenLabel(command()) || command().placeholder
const cards = () => all('.section-card > h2, .section-card > h3, .danger-zone > h2').map(text)
const describedBy = (el: Element) =>
  el
    .getAttribute('aria-describedby')
    ?.split(' ')
    .map((id) => text(document.getElementById(id)))
    .join(' ')

async function type(name: string, value: string) {
  field(name).value = value
  field(name).dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}

const choose = (label: string) => chooseOption(command(), label)

/** The confirmation's own buttons: the one that proceeds reads as the one that asks. */
const popoverButton = (label: string) =>
  all('.confirm-popover button').find((b) => text(b) === label)!

/** Submits the form once the firewall has checked the last edit. */
async function submit() {
  await verified()
  $('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}

describe('JobEditor', () => {
  it('shows a job in the cards of the mock', async () => {
    await openDrawer(nightlyId)
    expect(text($('.route-drawer h2'))).toBe('Nightly update')
    expect(cards()).toEqual(['Job', 'Schedule', 'Danger zone'])
    expect(field('enabled').checked).toBe(true)
    expect(chosen()).toBe('Automatic firmware update')
    expect(texts.map((name) => field(name).value)).toEqual([
      'Nightly update',
      '0',
      '3',
      '*',
      '*',
      '*',
      '',
    ])
    expect(button('Save')).toBeDefined()
    expect(button('Cancel')).toBeDefined()
  })

  it('labels and describes its fields', async () => {
    await openDrawer(nightlyId)
    const label = (name: string) => text($(`label[for="job-${name}"]`))
    expect(['enabled', 'command', ...texts].map(label)).toEqual([
      'Enabled',
      'Command*(required)',
      'Description*(required)',
      'Minutes*(required)',
      'Hours*(required)',
      'Day of the month*(required)',
      'Months*(required)',
      'Days of the week*(required)',
      'Parameters',
    ])
    expect(describedBy(field('enabled'))).toContain('Select if job is enabled')
    expect(describedBy(command())).toContain('Select the command')
    expect(describedBy(field('minutes'))).toContain('10,20,30 or 10-30')
    expect(describedBy(field('parameters'))).toContain('Each line represents a parameter')
  })

  it('saves what was changed, then closes', async () => {
    const { path, apply } = await openDrawer(nightlyId)
    field('enabled').click()
    await choose('Remote backup')
    await type('minutes', '*/15')
    await type('parameters', 'one\ntwo')
    await submit()
    expect(calls()).toEqual([
      [
        '/cron/settings/set_job/{uuid}',
        {
          job: {
            enabled: '0',
            description: 'Nightly update',
            command: 'system remote backup',
            minutes: '*/15',
            hours: '3',
            days: '*',
            months: '*',
            weekdays: '*',
            parameters: 'one\ntwo',
          },
        },
        { uuid: nightlyId },
      ],
    ])
    expect(path()).toBe(list)
    expect(apply.pending).toBe(true)
  })

  it('creates a job, with a command that the user chooses', async () => {
    vi.mocked(getJson).mockResolvedValue(
      item({ description: '', hours: '0', command: noneSelected })
    )
    const { path } = await openDrawer()
    expect(text($('.route-drawer h2'))).toBe('Add job')
    expect(cards()).toEqual(['Job', 'Schedule'])
    expect(chosen()).toBe('Select a command')
    vi.mocked(postJson).mockImplementation(async (path, body) =>
      isCheck(path)
        ? (body as { job: { command: string } }).job.command === ''
          ? { result: 'failed', validations: { 'job.command': 'Select a command from the list.' } }
          : { result: 'ok' }
        : { result: 'saved' }
    )
    await type('description', 'New')
    await vi.waitFor(() => expect(command().getAttribute('aria-invalid')).toBe('true'))
    expect(describedBy(command())).toContain('Select a command from the list.')
    expect(saveHint()).toBe(INVALID_HINT)

    await choose('Periodic interface reset')
    await verified()
    expect(isHeld()).toBe(false)
    await submit()
    expect(calls()[0]).toMatchObject([
      '/cron/settings/add_job',
      { job: { description: 'New', command: 'interface reconfigure', enabled: '1' } },
    ])
    expect(path()).toBe(list)
  })

  it('shows what the firewall says of a field as it is edited, and of the fields on saving', async () => {
    const { path } = await openDrawer(nightlyId)
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'job.weekdays': 'Value needs to be between 0 and 7.' },
    })
    await type('weekdays', '8')
    // The rule's own message shows first, then the firewall's.
    await vi.waitFor(() =>
      expect(describedBy(field('weekdays'))).toContain('Value needs to be between 0 and 7.')
    )
    expect(field('weekdays').getAttribute('aria-invalid')).toBe('true')
    expect(checks().at(-1)![1]).toMatchObject({ job: { weekdays: '8' } })
    expect(saveHint()).toBe(INVALID_HINT)
    expect(calls()).toEqual([])

    vi.mocked(postJson).mockImplementation(async (path) =>
      isCheck(path)
        ? { result: 'ok' }
        : {
            result: 'failed',
            validations: Object.fromEntries(
              ['command', ...texts].map((name) => [`job.${name}`, `Bad ${name}.`])
            ),
          }
    )
    await type('weekdays', '7')
    await verified()
    expect(isHeld()).toBe(false)
    await submit()
    for (const name of ['command', ...texts]) {
      expect(field(name).getAttribute('aria-invalid'), name).toBe('true')
      expect(describedBy(field(name))).toContain(`Bad ${name}.`)
    }
    expect(path()).toBe(`${list}/edit/${nightlyId}`)
  })

  it('keeps a command that the firewall no longer has, and says so', async () => {
    vi.mocked(getJson).mockResolvedValue(
      item({ description: 'Renew certificates', command: noneSelected })
    )
    await openDrawer(renewId)
    expect(chosen()).toBe('No longer available: acmeclient cron-auto-renew')
    await type('minutes', '5')
    await submit()
    expect(calls()[0]![1]).toMatchObject({
      job: { command: 'acmeclient cron-auto-renew', minutes: '5' },
    })
  })

  it('removes a job only after a confirmation, then closes', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    const { path, apply } = await openDrawer(nightlyId)
    await type('description', 'edited')
    button('Remove job')!.click()
    await vi.waitFor(() => expect($('.confirm-popover')).not.toBeNull())
    expect(text($('.confirm-popover strong'))).toBe('Remove "Nightly update"?')
    expect($('.confirm-popover')!.textContent).toContain(
      'The job stops running after Apply changes. This cannot be undone.'
    )
    expect(calls()).toEqual([])

    popoverButton('Remove job').click()
    await flushPromises()
    expect(calls()).toEqual([['/cron/settings/del_job/{uuid}', {}, { uuid: nightlyId }]])
    expect(path()).toBe(list)
    expect(apply.pending).toBe(true)
  })

  it('stays open and says why when the job cannot be removed', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'not found' })
    const { path } = await openDrawer(nightlyId)
    button('Remove job')!.click()
    await vi.waitFor(() => expect($('.confirm-popover')).not.toBeNull())
    popoverButton('Remove job').click()
    await flushPromises()
    expect(text($('.route-drawer [role="alert"]'))).toBe('Could not remove job "Nightly update".')
    expect(path()).toBe(`${list}/edit/${nightlyId}`)
  })
})

describe('JobEditor for a job of another module', () => {
  const foreign = item({
    origin: 'IDS',
    enabled: '0',
    description: 'ids rule updates',
    parameters: 'one\ntwo',
  })

  it('says whose job it is and shows its values as text', async () => {
    vi.mocked(getJson).mockResolvedValue(foreign)
    await openDrawer(idsId)
    expect(text($('.route-drawer h2'))).toBe('ids rule updates')
    expect(cards()).toEqual(['Job', 'Schedule'])
    expect(text($('.section-card .v-alert:not([class*=text-])'))).toBe(
      'This job belongs to IDS. Change it there; it cannot be edited or removed here.'
    )
    const terms = all('dt').map(text)
    const values = all('dd').map(text)
    expect(terms.map((term, i) => [term, values[i]])).toEqual([
      ['Enabled', 'No'],
      ['Description', 'ids rule updates'],
      ['Command', 'Automatic firmware update'],
      ['Minutes', '0'],
      ['Hours', '3'],
      ['Day of the month', '*'],
      ['Months', '*'],
      ['Days of the week', '*'],
      ['Parameters', 'one\ntwo'],
    ])
  })

  it('offers Close only', async () => {
    vi.mocked(getJson).mockResolvedValue(foreign)
    const { path } = await openDrawer(idsId)
    expect(all('input, select, textarea')).toEqual([])
    // The first is the × in the header.
    expect(all('.route-drawer button').map((b) => b.getAttribute('aria-label') ?? text(b))).toEqual(
      ['Close', 'Close']
    )
    await submit()
    expect(calls()).toEqual([])
    button('Close')!.click()
    await flushPromises()
    expect(path()).toBe(list)
  })

  it('tells a command that the firewall no longer has', async () => {
    vi.mocked(getJson).mockResolvedValue(item({ origin: 'AcmeClient', command: noneSelected }))
    await openDrawer(renewId)
    expect(all('dd').map(text)).toContain('No longer available: acmeclient cron-auto-renew')
  })
})
