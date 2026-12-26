import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import servicesCapture from '@/tests/fixtures/settings/core-hasync_status-services.json'
import versionCapture from '@/tests/fixtures/settings/core-hasync_status-version.json'
import servicesFixture from '@/tests/fixtures/settings/core-hasync_status-services.handmade.json'
import versionFixture from '@/tests/fixtures/settings/core-hasync_status-version.handmade.json'
import { getJson, postJson } from '@/lib/api'
import ServiceDetail from '../../components/ServiceDetail.vue'
import { useHasyncStatusStore } from '../../stores/status'
import StatusView from '../StatusView.vue'
import StatusActions from '../../components/StatusActions.vue'
import { recordToasts } from '@/tests/toasts'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

enableAutoUnmount(afterEach)

const list = '/settings/high-availability/status'

let answers: Record<string, () => unknown>

beforeEach(() => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  answers = {
    '/core/hasync_status/version': () => versionFixture,
    '/core/hasync_status/services': () => servicesFixture,
  }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => answers[path]!())
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok', response: 'done' })
})

/** The page with its buttons and its drawer, laid out as the routes do. */
const Layout = defineComponent({
  render: () => [
    h(RouterView, { name: 'actions' }),
    h(RouterView),
    h(RouterView, { name: 'detail' }),
  ],
})

async function openPage(path = list) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: list, components: { default: StatusView, actions: StatusActions } },
      {
        path: `${list}/edit/:id`,
        components: { default: StatusView, actions: StatusActions, detail: ServiceDetail },
        props: { detail: true },
      },
      { path: '/:p(.*)*', component: { template: '<div />' } },
    ],
  })
  await router.push(path)
  const wrapper = mount(Layout, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return { router, wrapper }
}

const page = () => document.querySelector<HTMLElement>('main, body')!
const drawer = () => document.querySelector<HTMLElement>('.route-drawer')!
const rows = () =>
  [...document.querySelectorAll('tbody tr')].map((tr) =>
    [...tr.querySelectorAll('th, td')].map((cell) => cell.textContent?.trim())
  )
const findButton = (label: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)
const button = (label: string) => {
  const found = findButton(label)
  if (!found) throw new Error(`No button "${label}"`)
  return found
}
/** The confirmation's own button, which has the same label as the one that opened it. */
const proceed = (label: string) => {
  const found = [...document.querySelectorAll<HTMLButtonElement>('.confirm-popover button')].find(
    (b) => b.textContent?.trim() === label
  )
  if (!found) throw new Error(`No confirmation button "${label}"`)
  return found
}
async function ask(label: string) {
  button(label).click()
  await vi.waitFor(() => expect(button(label).getAttribute('aria-expanded')).toBe('true'), {
    timeout: 20_000,
  })
}
const info = () =>
  Object.fromEntries(
    [...drawer().querySelectorAll('dt')].map((dt) => [
      dt.textContent,
      dt.nextElementSibling?.textContent,
    ])
  )
const isBlocked = (label: string) => button(label).disabled
/** The notices of a failure on the page, as the user reads them (an action's is empty until it fails). */
const alerts = () =>
  [...document.querySelectorAll<HTMLElement>('[role="alert"]')].filter(
    (alert) => alert.textContent?.trim() !== ''
  )
const alertTexts = () => alerts().map((alert) => alert.textContent?.trim())
const retry = () =>
  [...alerts()[0]!.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Retry')!

describe('StatusView', () => {
  it('shows the versions and the services, each a link to its drawer', async () => {
    await openPage()
    expect(page().textContent).toContain('Backup firewall versions')
    expect(
      [...document.querySelectorAll('dt')].map((dt) => [
        dt.textContent,
        dt.nextElementSibling?.textContent,
      ])
    ).toEqual([
      ['Firmware', '26.1.2'],
      ['Base', '26.1'],
      ['Kernel', '26.1'],
    ])
    expect(document.querySelector('caption')?.textContent).toBe('Services on the backup firewall')
    expect(rows()).toEqual([
      ['Unbound DNS', 'Running'],
      ['Kea DHCP', 'Stopped'],
      ['OpenVPN server', 'Running'],
      ['Road & Warrior', 'Stopped'],
      ['Packet Filter', 'Running'],
      ['Gateway Watcher', 'Running'],
      ['Web GUI', 'Running'],
    ])
    expect(
      document.querySelector('a[href="/settings/high-availability/status/edit/unbound"]')
    ).not.toBeNull()
    expect(
      document.querySelector('a[href="/settings/high-availability/status/edit/openvpn_1"]')
    ).not.toBeNull()
    expect(page().textContent).not.toContain('different version')
  })

  it('has no Save: there is nothing to save on this tab', async () => {
    await openPage()
    expect(findButton('Save')).toBeUndefined()
  })

  describe('when the backup firewall does not answer', () => {
    beforeEach(() => {
      answers['/core/hasync_status/version'] = () => versionCapture
      answers['/core/hasync_status/services'] = () => servicesCapture
    })

    it('says so, links to the configuration, and shows nothing else', async () => {
      await openPage()
      expect(page().textContent).toContain(
        'The backup firewall could not be reached (check user credentials).'
      )
      expect(
        document
          .querySelector('.v-alert a[href="/settings/high-availability/configuration"]')
          ?.textContent?.trim()
      ).toBe('Open Configuration')
      expect(page().textContent).not.toContain('Backup firewall versions')
      expect(page().textContent).not.toContain('reports no services')
      expect(document.querySelector('table')).toBeNull()
      expect(isBlocked('Synchronize and restart all services')).toBe(true)
    })
  })

  it('says that a request failed, not that the backup firewall is unreachable, and loads again on Retry', async () => {
    const { errors } = recordToasts()
    answers['/core/hasync_status/version'] = () => {
      throw new Error('network')
    }
    await openPage()
    expect(page().textContent).not.toContain('could not be reached')
    expect(alertTexts()).toEqual([
      expect.stringContaining('Could not load the versions of the backup firewall.'),
    ])
    expect(errors()).toEqual([])

    answers['/core/hasync_status/version'] = () => versionFixture
    retry().click()
    await flushPromises()
    expect(page().textContent).toContain('Backup firewall versions')
    expect(alertTexts()).toEqual([])
  })

  it('warns when the backup firewall runs another version', async () => {
    answers['/core/hasync_status/version'] = () => ({
      response: {
        ...versionFixture.response,
        firmware: { version: '26.1.1', _my_version: '26.1.2' },
      },
    })
    await openPage()
    expect(page().textContent).toContain(
      'The backup firewall runs a different version. Update it before you use the actions below, to avoid breakage.'
    )
    // A warning, not a stop: the actions stay.
    expect(isBlocked('Synchronize and restart all services')).toBe(false)
  })

  it('does not say that there are no services when the services could not be loaded', async () => {
    const { errors } = recordToasts()
    answers['/core/hasync_status/services'] = () => {
      throw new Error('network')
    }
    await openPage()
    expect(alertTexts()).toEqual([
      expect.stringContaining('Could not load the services of the backup firewall.'),
    ])
    expect(errors()).toEqual([])
    expect(page().textContent).not.toContain('reports no services')
  })

  it('does not say that there are no services while it asks a backup firewall that is back', async () => {
    answers['/core/hasync_status/version'] = () => versionCapture
    await openPage()
    expect(page().textContent).toContain('could not be reached')

    answers['/core/hasync_status/version'] = () => versionFixture
    let answer!: (value: unknown) => void
    answers['/core/hasync_status/services'] = () => new Promise((resolve) => (answer = resolve))
    void useHasyncStatusStore().load()
    await flushPromises()
    expect(page().textContent).toContain('Backup firewall versions')
    expect(page().textContent).not.toContain('reports no services')
    answer(servicesFixture)
    await flushPromises()
    expect(rows()).toHaveLength(7)
  })

  it('links a service whose instance has colons', async () => {
    await openPage()
    expect(document.querySelector(`a[href="${list}/edit/dpinger_%3Awatcher%3A"]`)).not.toBeNull()
  })

  it('says that the backup firewall reports no services, and offers no restart of all', async () => {
    answers['/core/hasync_status/services'] = () => servicesCapture
    await openPage()
    expect(page().textContent).toContain('The backup firewall reports no services.')
    expect(page().textContent).toContain('Backup firewall versions')
    expect(document.querySelector('table')).toBeNull()
    expect(isBlocked('Synchronize and restart all services')).toBe(true)
  })

  describe('Synchronize and restart all services', () => {
    it('calls nothing until it is confirmed', async () => {
      await openPage()
      await ask('Synchronize and restart all services')
      expect(document.body.textContent).toContain(
        "This pushes this firewall's configuration to the backup firewall and restarts every service listed here on it. Services on this firewall are not affected."
      )
      expect(postJson).not.toHaveBeenCalled()
      proceed('Synchronize and restart').click()
      await flushPromises()
      expect(postJson).toHaveBeenCalledExactlyOnceWith(
        '/core/hasync_status/restart_all',
        {},
        undefined,
        {
          timeout: 600_000,
        }
      )
    })

    it('shows its work, blocks the others, and reloads afterwards', async () => {
      await openPage()
      let answer!: (value: unknown) => void
      vi.mocked(postJson).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
      // While loading, the button shows "Loading…" instead of its label.
      const restartAll = button('Synchronize and restart all services')
      await ask('Synchronize and restart all services')
      proceed('Synchronize and restart').click()
      await flushPromises()
      expect(page().textContent).toContain('Waiting for the backup firewall to answer.')
      expect(restartAll.disabled).toBe(true)
      expect(restartAll.querySelector('[role=progressbar]')).not.toBeNull()

      answers['/core/hasync_status/services'] = () => ({
        rows: [{ name: 'unbound', description: 'Unbound DNS', status: false }],
      })
      answer({ status: 'ok', count: 5 })
      await flushPromises()
      expect(page().textContent).not.toContain('Waiting for the backup firewall')
      expect(rows()).toEqual([['Unbound DNS', 'Stopped']])
    })

    it('says that it is not known what happened when the backup firewall did not answer in time', async () => {
      vi.mocked(postJson).mockRejectedValue(
        Object.assign(new Error('timeout'), { code: 'ECONNABORTED', isAxiosError: true })
      )
      await openPage()
      await ask('Synchronize and restart all services')
      proceed('Synchronize and restart').click()
      await vi.waitFor(() =>
        expect(page().textContent).toContain('so it is not known whether the action worked')
      )
      expect(page().textContent).not.toContain('Could not synchronize')
    })
  })
})

describe('ServiceDetail', () => {
  it('shows a running service with Synchronize and restart and Stop', async () => {
    await openPage(`${list}/edit/unbound`)
    expect(drawer().querySelector('.route-drawer h2')?.textContent).toBe('Unbound DNS')
    expect(info()).toEqual({
      Service: 'unbound',
      Description: 'Unbound DNS',
      Status: 'Running',
    })
    expect(findButton('Synchronize and restart')).toBeDefined()
    expect(findButton('Stop')).toBeDefined()
    expect(findButton('Start')).toBeUndefined()
    expect(drawer().textContent).toContain(
      "Each action first pushes this firewall's configuration to the backup firewall, then runs there."
    )
    expect(findButton('Close')).toBeDefined()
  })

  it('shows a stopped service with Start only', async () => {
    await openPage(`${list}/edit/kea`)
    expect(info().Status).toBe('Stopped')
    expect(findButton('Start')).toBeDefined()
    expect(findButton('Stop')).toBeUndefined()
    expect(findButton('Synchronize and restart')).toBeUndefined()
  })

  it('has no Stop for a service that cannot be stopped', async () => {
    await openPage(`${list}/edit/pf`)
    expect(findButton('Synchronize and restart')).toBeDefined()
    expect(findButton('Stop')).toBeUndefined()
  })

  it('shows the instance of a service that has one', async () => {
    await openPage(`${list}/edit/openvpn_2`)
    expect(info()).toMatchObject({ Service: 'openvpn', Instance: '2', Status: 'Stopped' })
  })

  it('opens by an address that has the key encoded', async () => {
    answers['/core/hasync_status/services'] = () => ({
      rows: [{ name: 'x', description: 'Odd', id: 'a/b?c', status: true }],
    })
    await openPage(`${list}/edit/${encodeURIComponent('x_a/b?c')}`)
    expect(info()).toMatchObject({ Service: 'x', Instance: 'a/b?c' })
  })

  it.each([['pf'], ['webgui'], ['dpinger_:watcher:']])('has no Stop for %s', async (key) => {
    await openPage(`${list}/edit/${encodeURIComponent(key)}`)
    expect(findButton('Synchronize and restart')).toBeDefined()
    expect(findButton('Stop')).toBeUndefined()
  })

  it('says that the backup firewall could not be reached, not that the service is missing', async () => {
    answers['/core/hasync_status/version'] = () => versionCapture
    answers['/core/hasync_status/services'] = () => servicesCapture
    await openPage(`${list}/edit/unbound`)
    expect(drawer().textContent).toContain('The backup firewall could not be reached')
    expect(drawer().textContent).not.toContain('not found')
  })

  it('says that a service is not found', async () => {
    await openPage(`${list}/edit/gone`)
    expect(drawer().textContent).toContain('This entry was not found.')
    expect(findButton('Start')).toBeUndefined()
  })

  it('links the rows to an address that stays one segment', async () => {
    answers['/core/hasync_status/services'] = () => ({
      rows: [{ name: 'x', description: 'Odd', id: 'a/b?c', status: true }],
    })
    await openPage()
    expect(document.querySelector('tbody a')?.getAttribute('href')).toBe(`${list}/edit/x_a%2Fb%3Fc`)
  })

  describe.each([
    [
      'unbound',
      'Synchronize and restart',
      'restart',
      'Synchronize and restart Unbound DNS on the backup firewall?',
      "This firewall's configuration is pushed to the backup firewall first, then Unbound DNS is restarted on the backup firewall.",
    ],
    [
      'unbound',
      'Stop',
      'stop',
      'Stop Unbound DNS on the backup firewall?',
      'The service stops on the backup firewall after the configuration is pushed to it. It does not fail over while stopped.',
    ],
    [
      'kea',
      'Start',
      'start',
      'Start Kea DHCP on the backup firewall?',
      "This firewall's configuration is pushed to the backup firewall first, then Kea DHCP is started on the backup firewall.",
    ],
  ])('%s: %s', (name, label, action, title, message) => {
    it('calls nothing until it is confirmed', async () => {
      await openPage(`${list}/edit/${name}`)
      await ask(label)
      expect(document.body.textContent).toContain(title)
      expect(document.body.textContent).toContain(message)
      expect(postJson).not.toHaveBeenCalled()
      proceed(label).click()
      await flushPromises()
      expect(postJson).toHaveBeenCalledExactlyOnceWith(
        `/core/hasync_status/${action}/{service}`,
        {},
        { service: name },
        { timeout: 600_000 }
      )
    })
  })

  it('stays open and usable while an action runs: the others are blocked, the list reloads after', async () => {
    const { router } = await openPage(`${list}/edit/unbound`)
    let answer!: (value: unknown) => void
    vi.mocked(postJson).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
    // While loading, the button shows "Loading…" instead of its label.
    const stop = button('Stop')
    await ask('Stop')
    proceed('Stop').click()
    await flushPromises()
    expect(stop.disabled).toBe(true)
    expect(isBlocked('Synchronize and restart')).toBe(true)
    expect(isBlocked('Synchronize and restart all services')).toBe(true)
    expect(drawer().textContent).toContain('Waiting for the backup firewall to answer.')
    // The page leaves the notice to the drawer.
    expect(
      document.body.textContent?.match(/Waiting for the backup firewall to answer\./g)
    ).toHaveLength(1)

    answers['/core/hasync_status/services'] = () => ({
      rows: [{ name: 'unbound', description: 'Unbound DNS', status: false }],
    })
    answer({ status: 'ok', response: 'done' })
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(`${list}/edit/unbound`)
    expect(info().Status).toBe('Stopped')
    expect(findButton('Start')).toBeDefined()
    expect(isBlocked('Start')).toBe(false)
  })

  it('says why the backup firewall refused, in the drawer', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'error', message: 'Connection refused' })
    await openPage(`${list}/edit/unbound`)
    await ask('Stop')
    proceed('Stop').click()
    await vi.waitFor(() =>
      expect(drawer().textContent).toContain(
        'Could not stop Unbound DNS on the backup firewall. Connection refused'
      )
    )
    // Not in the page as well.
    expect(document.body.textContent?.match(/Connection refused/g)).toHaveLength(1)
  })
})
