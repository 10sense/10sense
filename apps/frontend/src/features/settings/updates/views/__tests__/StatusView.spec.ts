import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import info from '@/tests/fixtures/settings/core-firmware-info.handmade.json'
import { msg } from '@shared/i18n/message'
import none from '@/tests/fixtures/settings/core-firmware-status.json'
import updates from '@/tests/fixtures/settings/core-firmware-status.handmade.json'
import { useConnectionStore } from '@/features/app/stores/connectionStore'
import { useFirmwareStatusStore } from '../../stores/firmwareStatus'
import { useFirmwareJobStore } from '../../stores/job'
import FirmwareJobPanel from '../../components/FirmwareJobPanel.vue'
import { recordToasts, restoreConnection } from '@/tests/toasts'
import StatusView from '../StatusView.vue'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  recheck: vi.fn(),
}))
enableAutoUnmount(afterEach)

const nothingRuns = { status: 'ready', log: '' }
const releases = [
  { series: '26.1', version: '26.1.2', date: '2026-02-11' },
  { series: '25.7', version: '25.7.11', date: '2025-12-02' },
  { series: '25.7', version: '25.7.x', date: '0000-00-00' },
]

let answers: Record<string, unknown>
const reads = (path: string) => vi.mocked(getJson).mock.calls.filter(([p]) => p === path).length

beforeEach(() => {
  answers = {
    '/core/firmware/info': { ...info, changelog: releases },
    '/core/firmware/status': none,
  }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => answers[path as string] ?? nothingRuns)
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
})

async function mountView(path = '/settings/updates/status') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  const wrapper = mount(StatusView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return { wrapper, job: useFirmwareJobStore(), router }
}
type View = Awaited<ReturnType<typeof mountView>>['wrapper']
/** The alert that says `text`: the job panel may show one of its own. */
const alertWith = (wrapper: View, text: string) =>
  wrapper.findAll('[role="alert"]').find((el) => el.text().includes(text))
type Wrapper = Awaited<ReturnType<typeof mountView>>['wrapper']

const checkButton = (wrapper: Wrapper) =>
  wrapper.findAll('button').find((b) => b.text() === 'Check for updates')!

describe('Updates / Status', () => {
  it('shows the firmware status card with the installed version', async () => {
    const { wrapper } = await mountView()
    // Named for screen readers only.
    expect(wrapper.get('.section-card h2').text()).toBe('Firmware status')
    expect(wrapper.get('.section-card h2').classes()).toContain('d-sr-only')
    expect(wrapper.get('.section-card dt').text()).toBe('Installed version')
    expect(wrapper.get('.section-card dd').text()).toBe('OPNsense 26.1.2')
  })

  it('shows placeholders, not a spinner, while the version and the result load', async () => {
    vi.mocked(getJson).mockImplementation(() => new Promise(() => {}))
    const { wrapper } = await mountView()
    expect(wrapper.findAll('.section-card dt').map((dt) => dt.text())).toEqual([
      'Installed version',
      'Mirror',
    ])
    expect(wrapper.findAll('.section-card dd .v-skeleton-loader')).toHaveLength(2)
    expect(wrapper.find('.section-card .v-progress-circular').exists()).toBe(false)
    expect(wrapper.find('.section-card [role="status"] .v-alert').exists()).toBe(false)
  })

  it('always renders the firmware job panel, also without a job, below the status', async () => {
    const { wrapper } = await mountView()
    const panel = wrapper.findComponent(FirmwareJobPanel)
    expect(panel.exists()).toBe(true)
    const card = wrapper.get('.section-card').element
    expect(card.compareDocumentPosition(panel.element) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(
      0
    )
  })

  it('puts the job panel, compact, in a column next to the status', async () => {
    const { wrapper } = await mountView()
    const panel = wrapper.findComponent(FirmwareJobPanel)
    expect(panel.props('compact')).toBe(true)
    // The status card's column, not the card: the view gives the card its width.
    const column = wrapper.get('.section-card').element.parentElement!
    expect(panel.element.parentElement).toBe(column.parentElement)
    // Stacked below the `lg` breakpoint.
    expect([...column.parentElement!.classList]).toEqual(
      expect.arrayContaining(['d-flex', 'flex-column', 'flex-lg-row'])
    )
  })

  it('offers only the check when no check found anything', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.findAll('button').map((b) => b.text())).toEqual(['Check for updates'])
  })

  it('lists the releases newest first as the firewall sent them, with Intl dates', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.get('caption').text()).toBe('Releases')
    expect(wrapper.findAll('th[scope=col]').map((th) => th.text())).toEqual(['Release', 'Date'])
    // A heading names the table: its column headers are for screen readers only.
    expect(wrapper.findAll('h2').map((h) => h.text())).toContain('Release history')
    expect(wrapper.get('thead').classes()).toContain('d-sr-only')
    expect(
      wrapper.findAll('tbody tr').map((tr) => tr.findAll('th, td').map((c) => c.text()))
    ).toEqual([
      ['26.1.2 (installed)', 'Feb 11, 2026'],
      ['25.7.11', 'Dec 2, 2025'],
      // A date the firewall could not read is shown as it came.
      ['25.7.x', '0000-00-00'],
    ])
    expect(wrapper.get('tbody th').attributes('scope')).toBe('row')
  })

  it('marks the installed release in bold, and fades the ones before it', async () => {
    const { wrapper } = await mountView()
    const rows = wrapper.findAll('tbody tr')
    expect(rows.map((tr) => tr.get('th').text())).toEqual([
      '26.1.2 (installed)',
      '25.7.11',
      '25.7.x',
    ])
    expect(rows[0]!.classes()).toContain('font-weight-bold')
    expect(rows[0]!.get('th').classes()).not.toContain('font-weight-regular')
    expect(rows.slice(1).map((tr) => tr.classes('text-medium-emphasis'))).toEqual([true, true])
    expect(rows[1]!.get('th').classes()).toContain('font-weight-regular')
  })

  it('leaves newer releases as they are, and finds the release of a patch', async () => {
    answers['/core/firmware/info'] = { ...info, product_version: '25.7.11_2', changelog: releases }
    const { wrapper } = await mountView()
    const rows = wrapper.findAll('tbody tr')
    expect(rows.map((tr) => tr.classes())).toEqual([
      expect.not.arrayContaining(['font-weight-bold', 'text-medium-emphasis']),
      expect.arrayContaining(['font-weight-bold']),
      expect.arrayContaining(['text-medium-emphasis']),
    ])
    expect(rows[0]!.get('th').classes()).toContain('font-weight-regular')
    expect(rows[1]!.get('th').text()).toBe('25.7.11 (installed)')
  })

  it('opens the drawer of a release from its row', async () => {
    const { wrapper } = await mountView()
    const links = wrapper.findAll('tbody th a')
    expect(links.map((a) => [a.text(), a.attributes('href')])).toEqual([
      ['26.1.2 (installed)', '/settings/updates/status/edit/26.1.2'],
      ['25.7.11', '/settings/updates/status/edit/25.7.11'],
      ['25.7.x', '/settings/updates/status/edit/25.7.x'],
    ])
    expect(wrapper.findAll('tbody tr.cursor-pointer')).toHaveLength(3)
  })

  it('marks and fades nothing when the installed release is not listed', async () => {
    answers['/core/firmware/info'] = { ...info, product_version: '24.1', changelog: releases }
    const { wrapper } = await mountView()
    expect(
      wrapper.findAll('tbody tr.font-weight-bold, tbody tr.text-medium-emphasis')
    ).toHaveLength(0)
    expect(wrapper.text()).not.toContain('(installed)')
  })

  it('says so when the firewall lists no release', async () => {
    answers['/core/firmware/info'] = { ...info, changelog: [] }
    const { wrapper } = await mountView()
    expect(wrapper.text()).toContain('The firewall lists no releases.')
    expect(wrapper.find('table').exists()).toBe(false)
  })

  describe('the check', () => {
    it('does not start by itself', async () => {
      await mountView()
      expect(postJson).not.toHaveBeenCalled()
      expect(reads('/core/firmware/info')).toBe(1)
    })

    it('starts the check job when the button is pressed', async () => {
      const { wrapper, job } = await mountView()
      const start = vi.spyOn(job, 'start').mockResolvedValue(true)
      await checkButton(wrapper).trigger('click')
      expect(start).toHaveBeenCalledExactlyOnceWith('check')
    })

    it('blocks the button while a job runs, and does not start a second', async () => {
      const { wrapper, job } = await mountView()
      const start = vi.spyOn(job, 'start').mockResolvedValue(true)
      job.status = 'running'
      await flushPromises()
      const button = checkButton(wrapper)
      expect(button.attributes('disabled')).toBeDefined()
      await button.trigger('click')
      expect(start).not.toHaveBeenCalled()
    })

    it('shows the pressed button at work until the job ends, and frees it after', async () => {
      const { wrapper, job } = await mountView()
      vi.spyOn(job, 'start').mockImplementation(async () => {
        job.status = 'running'
        return true
      })
      // While loading, the button shows a spinner and is busy.
      const button = checkButton(wrapper)
      await button.trigger('click')
      await flushPromises()
      expect(button.find('.v-progress-circular').exists()).toBe(true)
      expect(button.attributes('aria-busy')).toBe('true')
      job.status = 'done'
      await flushPromises()
      expect(button.find('.v-progress-circular').exists()).toBe(false)
      expect(button.attributes('disabled')).toBeUndefined()
    })

    it('frees the button at once when the check was refused', async () => {
      const { wrapper, job } = await mountView()
      vi.spyOn(job, 'start').mockResolvedValue(false)
      await checkButton(wrapper).trigger('click')
      await flushPromises()
      expect(checkButton(wrapper).find('.v-progress-circular').exists()).toBe(false)
    })
  })

  describe('what the check found to install', () => {
    const showButton = (wrapper: Wrapper, label: string) =>
      wrapper.findAll('a.v-btn').find((a) => a.text() === label)

    it('shows Details as a button alone, linked to the drawer of the update', async () => {
      answers['/core/firmware/status'] = updates
      const { wrapper } = await mountView()
      const link = showButton(wrapper, 'Details...')!
      expect(link.attributes('href')).toBe('/settings/updates/status/update')
      // No alert around it, and not the firewall's words.
      expect(wrapper.find('.section-card .v-alert').exists()).toBe(false)
      expect(wrapper.text()).not.toContain('There are 3 updates available')
      // It does not install anything itself.
      expect(wrapper.text()).not.toContain('Update to')
    })

    it('links a major upgrade to the drawer the same way', async () => {
      answers['/core/firmware/status'] = { ...updates, status: 'upgrade' }
      const { wrapper } = await mountView()
      expect(showButton(wrapper, 'Details...')!.attributes('href')).toBe(
        '/settings/updates/status/update'
      )
    })

    it('puts the button beside the check, which waits until the update is installed', async () => {
      answers['/core/firmware/status'] = updates
      const { wrapper } = await mountView()
      const check = checkButton(wrapper)
      const link = showButton(wrapper, 'Details...')!
      expect(link.element.parentElement).toBe(check.element.parentElement)
      expect(check.element.nextElementSibling).toBe(link.element)
      expect(check.attributes('disabled')).toBeDefined()
    })
  })

  describe('what the firewall says of the check', () => {
    it('shows no notice for a firewall that has not checked', async () => {
      const { wrapper } = await mountView()
      expect(wrapper.find('.section-card .v-alert').exists()).toBe(false)
      expect(wrapper.text()).not.toContain('Last checked')
    })

    it('shows neither a notice nor a button when there are no updates', async () => {
      answers['/core/firmware/status'] = {
        ...updates,
        status: 'none',
        status_msg: 'There are no updates available on the selected mirror.',
      }
      const { wrapper } = await mountView()
      expect(wrapper.find('.section-card .v-alert').exists()).toBe(false)
      expect(wrapper.find('.section-card a.v-btn').exists()).toBe(false)
      expect(wrapper.text()).not.toContain('no updates')
    })

    it('shows no time of the check', async () => {
      answers['/core/firmware/status'] = updates
      const { wrapper } = await mountView()
      expect(wrapper.findAll('.section-card dt').map((dt) => dt.text())).toEqual([
        'Installed version',
        'Mirror',
      ])
      expect(wrapper.find('.section-card time').exists()).toBe(false)
    })

    it('shows the mirror of the check by its name and URL, with a dot for its state', async () => {
      answers['/core/firmware/status'] = updates
      answers['/core/firmware/get_options'] = {
        families: {},
        flavours: {},
        mirrors: { 'https://pkg.opnsense.org': 'OPNsense (HTTPS, Amsterdam, NL)' },
      }
      const { wrapper } = await mountView()
      const dd = wrapper.findAll('.section-card dd')[1]!
      expect(dd.text()).toContain('OPNsense (HTTPS, Amsterdam, NL)')
      expect(dd.text()).toContain('https://pkg.opnsense.org/FreeBSD:15:amd64/26.7')
      expect(dd.get('.status-dot').classes()).toContain('text-success')
      expect(dd.get('.d-sr-only').text()).toContain('Reachable')
    })

    it('shows a mirror that the check could not reach in red, and the URL alone without a name', async () => {
      answers['/core/firmware/status'] = { ...updates, status: 'error', connection: 'unresolved' }
      const { wrapper } = await mountView()
      const dd = wrapper.findAll('.section-card dd')[1]!
      expect(dd.text()).toContain('https://pkg.opnsense.org/FreeBSD:15:amd64/26.7')
      // Without a name the URL is the only line.
      expect(dd.find('.d-block').exists()).toBe(false)
      expect(dd.get('.status-dot').classes()).toContain('text-error')
      expect(dd.text()).toContain('Not reachable')
    })

    it('greys the mirror dot while a job runs', async () => {
      answers['/core/firmware/status'] = updates
      const { wrapper, job } = await mountView()
      job.status = 'running'
      await flushPromises()
      expect(wrapper.get('.section-card .status-dot').classes()).toContain('text-disabled')
    })

    it('shows an error of the check as an error', async () => {
      answers['/core/firmware/status'] = {
        ...updates,
        status: 'error',
        status_msg: 'No address record found for the selected mirror.',
      }
      const { wrapper } = await mountView()
      expect(wrapper.get('.section-card .v-alert.text-error').text()).toContain(
        'No address record found for the selected mirror.'
      )
    })

    it('keeps the old result, faded, while a job runs', async () => {
      answers['/core/firmware/status'] = updates
      const { wrapper, job } = await mountView()
      const faded = () => wrapper.findAll('.section-card .opacity-50').map((e) => e.text())
      expect(faded()).toEqual([])
      job.status = 'running'
      await flushPromises()
      // The mirror and the button (and the status region, empty here).
      expect(faded().filter(Boolean)).toHaveLength(2)
      expect(faded()).toContain('Details...')
    })

    it('shows no old result after a check that was given up and a failed read', async () => {
      const { errors } = recordToasts()
      answers['/core/firmware/status'] = updates
      const { wrapper, job } = await mountView()
      expect(wrapper.text()).toContain('Details...')
      job.status = 'running'
      await flushPromises()
      vi.mocked(getJson).mockImplementation(async (path) => {
        if ((path as string) === '/core/firmware/status') throw new Error('offline')
        return answers[path as string] ?? nothingRuns
      })
      job.status = 'failed'
      job.error = [msg('settings.updates.job.errors.start')]
      await flushPromises()
      expect(errors()).toEqual([])
      expect(alertWith(wrapper, 'Could not read the result of the update check.')).toBeDefined()
      expect(wrapper.text()).not.toContain('Details...')
    })

    it('says once, above the page, that the result could not be read, and reads it again when the firewall answers', async () => {
      const { errors } = recordToasts()
      vi.mocked(getJson).mockImplementation(async (path) => {
        if ((path as string) === '/core/firmware/status') throw new Error('offline')
        return answers[path as string] ?? nothingRuns
      })
      const { wrapper } = await mountView()
      // One alert above the page, none in the card, no toast.
      const said = () =>
        wrapper
          .findAll('[role="alert"]')
          .filter((el) => el.text().includes('Could not read the result of the update check.'))
      expect(said()).toHaveLength(1)
      expect(errors()).toEqual([])
      expect(wrapper.find('.section-card .v-alert').exists()).toBe(false)
      vi.mocked(getJson).mockClear()
      vi.mocked(getJson).mockImplementation(async (path) => answers[path as string] ?? nothingRuns)
      restoreConnection()
      await flushPromises()
      expect(vi.mocked(getJson)).toHaveBeenCalledWith('/core/firmware/status')
      expect(said()).toHaveLength(0)
      expect(errors()).toEqual([])
    })

    it('reads the result again with Retry', async () => {
      vi.mocked(getJson).mockImplementation(async (path) => {
        if ((path as string) === '/core/firmware/status') throw new Error('offline')
        return answers[path as string] ?? nothingRuns
      })
      const { wrapper } = await mountView()
      answers['/core/firmware/status'] = updates
      vi.mocked(getJson).mockImplementation(async (path) => answers[path as string] ?? nothingRuns)
      await alertWith(wrapper, 'Could not read the result of the update check.')!
        .findAll('button')
        .find((b) => b.text() === 'Retry')!
        .trigger('click')
      await flushPromises()
      expect(alertWith(wrapper, 'Could not read the result of the update check.')).toBeUndefined()
      expect(wrapper.text()).toContain('Details...')
    })

    it('says nothing could be read while the firewall reboots', async () => {
      vi.mocked(getJson).mockImplementation(async (path) => {
        if ((path as string) === '/core/firmware/status') throw new Error('offline')
        return answers[path as string] ?? nothingRuns
      })
      const { wrapper, job } = await mountView()
      job.status = 'rebooting'
      await flushPromises()
      expect(wrapper.text()).not.toContain('Could not read the result of the update check.')
    })

    it('says that the system is up to date beside the check', async () => {
      answers['/core/firmware/status'] = {
        ...none,
        product: { product_check: { connection: 'ok' } },
      }
      const { wrapper } = await mountView()
      const row = checkButton(wrapper).element.parentElement!
      expect(row.textContent).toContain('The system is up to date.')
      expect(wrapper.find('.section-card .v-alert').exists()).toBe(false)
    })

    it('says nothing is up to date when there are updates', async () => {
      answers['/core/firmware/status'] = updates
      const { wrapper } = await mountView()
      expect(wrapper.text()).not.toContain('The system is up to date.')
    })

    it('closes the drawer and checks again when the firewall is back from the reboot', async () => {
      const { wrapper, job } = await mountView()
      const start = vi.spyOn(job, 'start').mockResolvedValue(true)
      await wrapper.vm.$router.push('/settings/updates/status/update')
      job.action = 'update'
      job.status = 'rebooting'
      await flushPromises()
      expect(start).not.toHaveBeenCalled()
      // The reboot modal tells of it, not the connection-lost dialog.
      const connection = useConnectionStore()
      expect(connection.downtimeExpected).toBe(true)
      job.status = 'rebooted'
      await flushPromises()
      expect(connection.downtimeExpected).toBe(false)
      expect(start).toHaveBeenCalledExactlyOnceWith('check')
      expect(wrapper.vm.$router.currentRoute.value.path).toBe('/settings/updates/status')
    })

    it('checks nothing again when a job ends without a reboot', async () => {
      const { job } = await mountView()
      const start = vi.spyOn(job, 'start').mockResolvedValue(true)
      job.status = 'running'
      await flushPromises()
      job.status = 'done'
      await flushPromises()
      expect(start).not.toHaveBeenCalled()
    })

    it('opens the drawer of the update when a check of ours finds one', async () => {
      const { wrapper, job } = await mountView()
      answers['/core/firmware/status'] = updates
      job.action = 'check'
      job.status = 'running'
      await flushPromises()
      expect(wrapper.vm.$router.currentRoute.value.path).toBe('/settings/updates/status')
      // The job store calls back when a job ends; the result is read again.
      job.status = 'done'
      await useFirmwareStatusStore().load()
      await flushPromises()
      expect(wrapper.vm.$router.currentRoute.value.path).toBe('/settings/updates/status/update')
      // The button stays.
      expect(wrapper.findAll('a.v-btn').map((a) => a.text())).toContain('Details...')
    })

    it('opens nothing when a check finds no update', async () => {
      const { wrapper, job } = await mountView()
      job.action = 'check'
      job.status = 'running'
      await flushPromises()
      job.status = 'done'
      await useFirmwareStatusStore().load()
      await flushPromises()
      expect(wrapper.vm.$router.currentRoute.value.path).toBe('/settings/updates/status')
    })

    it('opens nothing for a job of unknown kind that ends', async () => {
      const { wrapper, job } = await mountView()
      answers['/core/firmware/status'] = updates
      job.action = null
      job.status = 'running'
      await flushPromises()
      job.status = 'done'
      await useFirmwareStatusStore().load()
      await flushPromises()
      expect(wrapper.vm.$router.currentRoute.value.path).toBe('/settings/updates/status')
    })

    it('leaves the output of an update or upgrade to its drawer', async () => {
      const { wrapper, job } = await mountView()
      for (const action of ['update', 'upgrade'] as const) {
        job.action = action
        job.status = 'running'
        job.log = 'Fetching base-26.7.8-amd64.txz: done'
        await flushPromises()
        expect(wrapper.get('.job-column').classes()).toContain('d-sr-only')
      }
    })

    it('shows the output of a job found running, of unknown kind', async () => {
      const { wrapper, job } = await mountView()
      job.action = null
      job.status = 'running'
      job.log = 'Fetching base-26.7.8-amd64.txz: done'
      await flushPromises()
      expect(wrapper.get('.job-column').classes()).not.toContain('d-sr-only')
    })

    it('hides the output of a check that went well, and keeps that of a failed one', async () => {
      const { wrapper, job } = await mountView()
      const panel = () => wrapper.get('.job-column')
      job.action = 'check'
      job.status = 'running'
      job.log = 'Your packages are up to date.'
      await flushPromises()
      expect(panel().classes()).not.toContain('d-sr-only')
      job.status = 'done'
      await flushPromises()
      expect(panel().classes()).toContain('d-sr-only')
      job.status = 'failed'
      job.error = [msg('settings.updates.job.errors.start')]
      await flushPromises()
      expect(panel().classes()).not.toContain('d-sr-only')
    })
  })

  it('reads the status again each time the tab opens', async () => {
    await mountView()
    await mountView()
    expect(reads('/core/firmware/status')).toBe(2)
  })

  it('says that the package information could not be loaded, and loads it again when the firewall answers', async () => {
    const { errors } = recordToasts()
    let failed = false
    vi.mocked(getJson).mockImplementation(async (path) => {
      if (path === '/core/firmware/info' && !failed) {
        failed = true
        throw new Error('offline')
      }
      return answers[path as string] ?? nothingRuns
    })
    const { wrapper } = await mountView()
    expect(errors()).toEqual([])
    expect(alertWith(wrapper, 'Could not load the package information.')).toBeDefined()
    // The releases are not known: no table, and no claim that there are none.
    expect(wrapper.find('table').exists()).toBe(false)
    restoreConnection()
    await flushPromises()
    expect(alertWith(wrapper, 'Could not load the package information.')).toBeUndefined()
    expect(wrapper.get('.section-card dd').text()).toBe('OPNsense 26.1.2')
  })
  it('keeps the releases when only the result of the last check could not be read', async () => {
    vi.mocked(getJson).mockImplementation(async (path) => {
      if ((path as string) === '/core/firmware/status') throw new Error('offline')
      return answers[path as string] ?? nothingRuns
    })
    const { wrapper } = await mountView()
    expect(wrapper.findAll('.v-alert').some((alert) => alert.find('button').exists())).toBe(true)
    expect(wrapper.find('table').exists()).toBe(true)
  })
})
