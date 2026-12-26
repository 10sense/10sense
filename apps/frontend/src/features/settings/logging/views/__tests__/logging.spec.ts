import { inShell } from '@/tests/reconfigureShell'
import { choose, chosenLabel } from '@/tests/select'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import settingsFixture from '@/tests/fixtures/settings/syslog-settings-get.json'
import emptySearch from '@/tests/fixtures/settings/syslog-settings-search_destinations.json'
import searchFixture from '@/tests/fixtures/settings/syslog-settings-search_destinations.handmade.json'
import destinationFixture from '@/tests/fixtures/settings/syslog-settings-get_destination.handmade.json'
import DestinationEditor from '../../components/DestinationEditor.vue'
import { settingsPaths } from '../../../paths'
import LocalView from '../LocalView.vue'
import RemoteView from '../RemoteView.vue'
import SettingsFrame from '../../../components/SettingsFrame.vue'
import { recordToasts, restoreConnection } from '@/tests/toasts'
import { INVALID_HINT, saveHint, verified } from '@/tests/saveButton'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))

enableAutoUnmount(afterEach)

/** For specs that open a popover, which over a whole page takes jsdom seconds on a busy machine. */
const POPOVER_TIMEOUT = 20_000

const { loggingLocal, loggingRemote } = settingsPaths
const id = searchFixture.rows[0]!.uuid
const editUrl = `${loggingRemote}/edit/${id}`

const isCheck = (path: unknown) => String(path).startsWith('/tensense/model/')

let answers: Record<string, unknown>
let router: Router

beforeEach(() => {
  setActivePinia(createPinia())
  answers = {
    '/syslog/settings/set': { result: 'saved' },
    '/syslog/settings/add_destination': { result: 'saved' },
    '/syslog/settings/set_destination/{uuid}': { result: 'saved' },
    '/syslog/settings/del_destination/{uuid}': { result: 'deleted' },
    '/syslog/service/reconfigure': { status: 'ok' },
    '/syslog/service/reset': { status: 'ok' },
  }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      structuredClone(path === '/syslog/settings/get' ? settingsFixture : destinationFixture)
    )
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) => (isCheck(path) ? { result: 'ok' } : answers[path]))
})

/** Opens a page of the app, its drawer included. */
async function open(path: string) {
  const remote = { default: RemoteView, detail: DestinationEditor }
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        // The page's frame: the title, the pending-changes button, the tabs.
        path: '/settings/logging',
        meta: { page: 'settings/logging' },
        component: { render: () => h(SettingsFrame, { page: 'logging' }) },
        children: [
          { path: loggingLocal, component: LocalView },
          { path: loggingRemote, component: RemoteView },
          { path: `${loggingRemote}/create`, components: remote },
          { path: `${loggingRemote}/edit/:id`, components: remote, props: { detail: true } },
        ],
      },
      { path: '/:rest(.*)*', component: { template: '<div />' } },
    ],
  })
  await router.push(path)
  const Root = defineComponent({
    render: () => h('main', { tabindex: -1 }, h(RouterView)),
  })
  mount(inShell(Root), {
    attachTo: document.body,
    global: { plugins: [router], stubs: { PendingChangesButton: false } },
  })
  await flushPromises()
}

const all = <E extends HTMLElement>(selector: string) => [
  ...document.body.querySelectorAll<E>(selector),
]
const textOf = (element: Element | null | undefined) => element?.textContent?.trim()
const button = (label: string) => all('button').find((b) => textOf(b) === label)
/** The notices of a failure on the page, as the user reads them (an action's is empty until it fails). */
const loadErrors = () =>
  all('[role="alert"]')
    .map(textOf)
    .filter((text) => text !== '')
/** The control with this label, less the mark of a required field. */
function field<E extends HTMLElement = HTMLInputElement>(label: string): E {
  const found = all<HTMLLabelElement>('label').find(
    (l) => textOf(l)?.replace('*(required)', '') === label
  )
  return found?.control as unknown as E
}
/** The card or group with this heading. */
const group = (legend: string) =>
  all('legend, .section-card > h2').find((l) => textOf(l) === legend)?.parentElement
const checkbox = (legend: string, label: string) =>
  [...group(legend)!.querySelectorAll('label')].find((l) => textOf(l) === label)!
    .control as HTMLInputElement
/** The text of the elements that describe it, i.e. its help and error. */
const description = (element: Element | null | undefined) =>
  (element?.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((ref) => textOf(document.getElementById(ref)))
    .join(' ')
/** The paths posted to, but the live checks'. */
const saves = () => vi.mocked(postJson).mock.calls.filter(([path]) => !isCheck(path))
const posts = () =>
  vi
    .mocked(postJson)
    .mock.calls.map(([path]) => path)
    .filter((path) => !isCheck(path))

async function click(element: HTMLElement | undefined) {
  element!.click()
  await flushPromises()
}
/** Presses Save once the firewall has checked the last edit. */
async function save() {
  await verified()
  await click(button('Save'))
}
async function type(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}
/** Presses the button that asks for a confirmation, and waits until that has opened. */
async function ask(label: string) {
  const trigger = button(label)!
  await click(trigger)
  await vi.waitFor(() => expect(trigger.getAttribute('aria-expanded')).toBe('true'), 10_000)
}
/** Presses a button of the open confirmation. */
const answer = (label: string) =>
  click(all('.confirm-popover button').find((b) => textOf(b) === label))

describe('Logging / Local', () => {
  it('shows the settings, with their help', async () => {
    await open(loggingLocal)
    expect(textOf(group('Local logging')?.querySelector(':scope > h2'))).toBe('Local logging')
    expect(field('Enable local logging').checked).toBe(true)
    expect(field('Maximum preserved files').value).toBe('31')
    expect(field('Maximum file size (MB)').value).toBe('')
    expect(description(field('Enable local logging'))).toBe(
      'Enable writing log files to the local disk.'
    )
    expect(description(field('Maximum preserved files'))).toContain('Number of logs to preserve.')
    expect(description(field('Maximum file size (MB)'))).toContain(
      'Maximum file size per log file.'
    )
  })

  it('saves and applies what was edited', async () => {
    await open(loggingLocal)
    await click(field('Enable local logging'))
    await type(field('Maximum file size (MB)'), '10')
    await save()
    expect(saves()[0]).toEqual([
      '/syslog/settings/set',
      { syslog: { general: { loglocal: '0', maxpreserve: '31', maxfilesize: '10' } } },
    ])
    expect(posts()).toEqual(['/syslog/settings/set', '/syslog/service/reconfigure'])
  })

  it('has the firewall check the settings as they are edited, and shows its message', async () => {
    await open(loggingLocal)
    const rejected = {
      result: 'failed',
      validations: { 'general.maxpreserve': ['Invalid integer value.'] },
    }
    vi.mocked(postJson).mockImplementation(async (path) =>
      isCheck(path) ? rejected : answers[path as string]
    )
    await type(field('Maximum preserved files'), '9')
    await vi.waitFor(() =>
      expect(description(field('Maximum preserved files'))).toContain('Invalid integer value.')
    )
    expect(saveHint()).toBe(INVALID_HINT)
    expect(vi.mocked(postJson)).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}',
      { general: { loglocal: '1', maxpreserve: '9', maxfilesize: '' } },
      { module: 'syslog', controller: 'settings', path: 'general' }
    )
    expect(saves()).toEqual([])
  })

  it.each([
    ['loglocal', 'Enable local logging'],
    ['maxpreserve', 'Maximum preserved files'],
    ['maxfilesize', 'Maximum file size (MB)'],
  ])('shows a rejected %s on its field and in the summary', async (name, label) => {
    answers['/syslog/settings/set'] = {
      result: 'failed',
      validations: { [`syslog.general.${name}`]: 'Bad value.' },
    }
    await open(loggingLocal)
    await type(field('Maximum preserved files'), '30')
    await save()
    expect(field(label).getAttribute('aria-invalid')).toBe('true')
    expect(description(field(label))).toContain('Bad value.')
    // The summary opens with a transition.
    const link = () => all('[role=alert] a').find((a) => textOf(a) === label)
    await vi.waitFor(() => expect(link()).toBeDefined())
    await click(link())
    expect(document.activeElement).toBe(field(label))
  })

  it('offers to apply again what is saved but not active', async () => {
    answers['/syslog/service/reconfigure'] = { status: 'failed' }
    await open(loggingLocal)
    await type(field('Maximum preserved files'), '30')
    await save()
    const notice = 'The settings are saved, but not active yet.'
    expect(document.body.textContent).toContain(notice)

    answers['/syslog/service/reconfigure'] = { status: 'ok' }
    vi.mocked(postJson).mockClear()
    await click(button('Apply again'))
    expect(posts()).toEqual(['/syslog/service/reconfigure'])
    expect(document.body.textContent).not.toContain(notice)
  })

  it(
    'resets the log files when that is confirmed',
    async () => {
      await open(loggingLocal)
      await ask('Reset log files')
      expect(document.body.textContent).toContain('This erases all local log data.')
      expect(posts()).toEqual([])
      await answer('Reset')
      expect(posts()).toEqual(['/syslog/service/reset'])
    },
    POPOVER_TIMEOUT
  )

  it(
    'resets nothing when the user cancels',
    async () => {
      await open(loggingLocal)
      await ask('Reset log files')
      await answer('Cancel')
      expect(posts()).toEqual([])
    },
    POPOVER_TIMEOUT
  )

  it(
    'announces that the reset failed',
    async () => {
      answers['/syslog/service/reset'] = { status: 'failed' }
      await open(loggingLocal)
      await ask('Reset log files')
      await answer('Reset')
      expect(all('[role=alert]').map(textOf)).toContain('Could not reset the log files.')
    },
    POPOVER_TIMEOUT
  )
})

describe('Logging / Remote', () => {
  it('lists the destinations, and has no Save', async () => {
    await open(loggingRemote)
    const table = all('table')[0]!
    expect(textOf(table.querySelector('caption'))).toBe('Remote destinations')
    expect([...table.querySelectorAll('thead th[scope=col]')].map(textOf)).toEqual([
      'Description',
      'Transport',
      'Hostname',
      'Port',
    ])
    expect([...table.querySelectorAll('tbody tr > *')].map(textOf)).toEqual([
      'Central syslog',
      'UDP(4)',
      '192.0.2.20',
      '514',
    ])
    expect(table.querySelector('tbody th[scope=row] a')?.getAttribute('href')).toBe(editUrl)
    expect(
      all('a')
        .find((a) => textOf(a) === 'Add destination')
        ?.getAttribute('href')
    ).toBe(`${loggingRemote}/create`)
    expect(button('Save')).toBeUndefined()
    expect(button('Apply changes')).toBeUndefined()
  })

  it('links a destination without a description by its host', async () => {
    const row = { ...searchFixture.rows[0], description: '' }
    vi.mocked(postSearch).mockResolvedValue({ rows: [row] })
    await open(loggingRemote)
    expect(textOf(all('tbody th a')[0])).toBe('192.0.2.20')
  })

  it('says that there are no destinations', async () => {
    vi.mocked(postSearch).mockResolvedValue(emptySearch)
    await open(loggingRemote)
    expect(document.body.textContent).toContain('There are no remote destinations.')
  })

  it('reports a failed load, loads again when the firewall answers, and does not claim that the list is empty', async () => {
    const { errors } = recordToasts()
    vi.mocked(postSearch).mockRejectedValueOnce(new Error('network'))
    await open(loggingRemote)
    expect(loadErrors()).toEqual([expect.stringContaining('Could not load the destinations.')])
    expect(errors()).toEqual([])
    expect(document.body.textContent).not.toContain('There are no remote destinations.')
    // Adding needs no list.
    expect(all('a').map(textOf)).toContain('Add destination')
    restoreConnection()
    await flushPromises()
    expect(all('tbody tr')).toHaveLength(1)
    expect(loadErrors()).toEqual([])
  })

  it('loads again on Retry after a failed load', async () => {
    vi.mocked(postSearch).mockRejectedValueOnce(new Error('network'))
    await open(loggingRemote)
    expect(all('tbody tr')).toHaveLength(0)
    await click(button('Retry'))
    expect(all('tbody tr')).toHaveLength(1)
    expect(loadErrors()).toEqual([])
  })

  it('applies saved changes on request', async () => {
    await open(editUrl)
    await type(field('Description'), 'Archive')
    await save()
    expect(router.currentRoute.value.path).toBe(loggingRemote)
    // With the count of what is saved: the destination.
    const apply = all('button').find((b) => textOf(b) === 'Apply changes 1')
    expect(apply).toBeDefined()
    await click(apply)
    expect(posts().pop()).toBe('/syslog/service/reconfigure')
    expect(button('Apply changes')).toBeUndefined()
  })
})

describe('destination drawer', () => {
  /** The facilities are a long list: it starts closed, with its checkboxes not in the document. */
  const openFacilities = () => click(document.getElementById('destination-facility-toggle')!)

  const title = () => textOf(all('.route-drawer h2')[0])

  it('shows the destination', async () => {
    await open(editUrl)
    expect(title()).toBe('Central syslog')
    expect(
      all('.route-drawer :is(.section-card > h2, .section-card > h3, .danger-zone > h2)').map(
        textOf
      )
    ).toEqual(['Destination', 'What to send', 'Danger zone'])
    expect(all('.route-drawer fieldset > legend').map(textOf)).toEqual([
      'Applications',
      'Levels',
      'Facilities',
    ])
    expect(field('Enabled').checked).toBe(true)
    expect(chosenLabel(field('Transport'))).toBe('UDP(4)')
    expect(field('Hostname').value).toBe('192.0.2.20')
    expect(field('Port').value).toBe('514')
    expect(field('Port').inputMode).toBe('numeric')
    expect(chosenLabel(field('Certificate'))).toBe('None')
    expect(field('RFC5424').checked).toBe(false)
    expect(field('Suppress duplicate messages').checked).toBe(true)
    expect(field('Description').value).toBe('Central syslog')
    expect(checkbox('Applications', 'resolver (unbound)').checked).toBe(true)
    expect(checkbox('Levels', 'error').checked).toBe(true)
    expect(checkbox('Levels', 'debug').checked).toBe(false)
    await openFacilities()
    expect(group('Facilities')!.querySelectorAll('input[type=checkbox]')).toHaveLength(23)
  })

  it('explains the fields', async () => {
    await open(editUrl)
    expect(description(field('Enabled'))).toBe('Set this option to enable this destination.')
    expect(description(field('Transport'))).toBe('How messages are sent.')
    expect(description(field('Certificate'))).toContain('Transport certificate to use')
    expect(description(field('RFC5424'))).toContain('Use RFC5424 formatted messages')
    expect(description(field('Suppress duplicate messages'))).toContain('for 30 seconds')
    expect(description(field('Description'))).toContain('for your reference')
    expect(description(group('Applications'))).toContain('Choose which applications')
    expect(description(group('Levels'))).toContain('Choose which levels')
    expect(description(group('Facilities'))).toContain('Choose which facilities')
  })

  it('saves every field and closes', async () => {
    await open(editUrl)
    await click(field('Enabled'))
    await choose(field('Transport'), 'TLS(6)')
    await type(field('Hostname'), '2001:db8::1')
    await type(field('Port'), '6514')
    await choose(field('Certificate'), 'Web GUI TLS certificate')
    await click(field('RFC5424'))
    await click(field('Suppress duplicate messages'))
    await type(field('Description'), 'Archive')
    await click(checkbox('Applications', 'audit (audit)'))
    await click(checkbox('Levels', 'debug'))
    await openFacilities()
    await click(checkbox('Facilities', 'mail system'))
    await save()
    expect(saves()).toEqual([
      [
        '/syslog/settings/set_destination/{uuid}',
        {
          destination: {
            enabled: '0',
            transport: 'tls6',
            hostname: '2001:db8::1',
            port: '6514',
            certificate: '5f1e2d3c4b5a6',
            rfc5424: '1',
            suppress: '0',
            description: 'Archive',
            program: 'unbound',
            level: 'err,crit,debug',
            facility: 'mail',
          },
        },
        { uuid: id },
      ],
    ])
    expect(router.currentRoute.value.path).toBe(loggingRemote)
  })

  it.each([
    ['edit', editUrl],
    ['create', `${loggingRemote}/create`],
  ])('hides the field that the firewall does not have (%s)', async (_, url) => {
    // A release without the field, such as 26.7.7.
    const destination: Partial<typeof destinationFixture.destination> = {
      ...destinationFixture.destination,
    }
    delete destination.suppress
    vi.mocked(getJson).mockResolvedValue({ destination })
    await open(url)
    expect(field('RFC5424')).toBeDefined()
    expect(field('Suppress duplicate messages')).toBeUndefined()
    await type(field('Description'), 'Archive')
    await save()
    expect(saves()[0]?.[1]).toHaveProperty('destination.description', 'Archive')
    expect(saves()[0]?.[1]).not.toHaveProperty('destination.suppress')
    expect(router.currentRoute.value.path).toBe(loggingRemote)
  })

  it('adds a destination', async () => {
    await open(`${loggingRemote}/create`)
    expect(title()).toBe('Add destination')
    expect(button('Remove destination')).toBeUndefined()
    await type(field('Description'), 'Archive')
    await save()
    expect(posts()).toEqual(['/syslog/settings/add_destination'])
  })

  it.each([
    ['enabled', () => field('Enabled')],
    ['transport', () => field('Transport')],
    ['hostname', () => field('Hostname')],
    ['port', () => field('Port')],
    ['certificate', () => field('Certificate')],
    ['rfc5424', () => field('RFC5424')],
    ['suppress', () => field('Suppress duplicate messages')],
    ['description', () => field('Description')],
  ])('shows a rejected %s on its field', async (name, control) => {
    answers['/syslog/settings/set_destination/{uuid}'] = {
      result: 'failed',
      validations: { [`destination.${name}`]: 'Bad value.' },
    }
    await open(editUrl)
    await type(field('Description'), 'Archive')
    await save()
    expect(control().getAttribute('aria-invalid')).toBe('true')
    expect(description(control())).toContain('Bad value.')
    expect(router.currentRoute.value.path).toBe(editUrl)
  })

  it.each([
    ['program', 'Applications'],
    ['level', 'Levels'],
    ['facility', 'Facilities'],
  ])('shows a rejected %s on its group', async (name, legend) => {
    answers['/syslog/settings/set_destination/{uuid}'] = {
      result: 'failed',
      validations: { [`destination.${name}`]: 'Bad value.' },
    }
    await open(editUrl)
    await type(field('Description'), 'Archive')
    await save()
    expect(description(group(legend))).toContain('Bad value.')
    // A closed group has its error on the button that opens it.
    const control = group(legend)!.querySelector(`#destination-${name}-toggle, input`)
    expect(control?.getAttribute('aria-invalid')).toBe('true')
  })

  it('drops the complaint about the address when the transport changes', async () => {
    const message = 'Transport protocol does not match address in hostname'
    answers['/syslog/settings/set_destination/{uuid}'] = {
      result: 'failed',
      validations: { 'destination.hostname': message },
    }
    await open(editUrl)
    await type(field('Description'), 'Archive')
    await save()
    expect(description(field('Hostname'))).toContain(message)
    await choose(field('Transport'), 'UDP(6)')
    expect(field('Hostname').hasAttribute('aria-invalid')).toBe(false)
  })

  it(
    'removes the destination only when that is confirmed',
    async () => {
      await open(editUrl)
      await type(field('Description'), 'not saved')
      await ask('Remove destination')
      // The name as saved.
      expect(document.body.textContent).toContain('Remove "Central syslog"?')
      expect(document.body.textContent).toContain(
        'Logs stop going to this destination after Apply changes.'
      )
      expect(posts()).toEqual([])
      await answer('Remove destination')
      expect(posts()).toEqual(['/syslog/settings/del_destination/{uuid}'])
      expect(router.currentRoute.value.path).toBe(loggingRemote)
      expect(button('Apply changes 1')).toBeDefined()
    },
    POPOVER_TIMEOUT
  )

  it(
    'stays open and says so when the removal fails',
    async () => {
      answers['/syslog/settings/del_destination/{uuid}'] = { result: 'not found' }
      await open(editUrl)
      await ask('Remove destination')
      await answer('Remove destination')
      expect(all('[role=alert]').map(textOf)).toContain('Could not remove "Central syslog".')
      expect(router.currentRoute.value.path).toBe(editUrl)
    },
    POPOVER_TIMEOUT
  )
})
