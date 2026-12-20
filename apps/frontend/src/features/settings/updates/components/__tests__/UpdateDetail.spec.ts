import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { text as text_ } from '@shared/i18n/message'
import { getJson, postJson } from '@/lib/api'
import info from '@/tests/fixtures/settings/core-firmware-info.handmade.json'
import none from '@/tests/fixtures/settings/core-firmware-status.json'
import updates from '@/tests/fixtures/settings/core-firmware-status.handmade.json'
import StatusView from '../../views/StatusView.vue'
import { useFirmwareJobStore } from '../../stores/job'
import { useFirmwareInfoStore } from '../../stores/firmwareInfo'
import UpdateDetail from '../UpdateDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const TAB = '/settings/updates/status'
const DRAWER = `${TAB}/update`

let answers: Record<string, unknown>

beforeEach(() => {
  answers = { '/core/firmware/info': info, '/core/firmware/status': updates }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => answers[path as string] ?? { status: 'ready', log: '' })
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
})

// The tab and its drawer, as the shell shows them.
const Shell = defineComponent({
  render: () => [h('main', h(RouterView)), h(RouterView, { name: 'detail' })],
})
let router: Router

async function open(status: unknown = updates) {
  answers['/core/firmware/status'] = status
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: TAB, component: StatusView },
      { path: DRAWER, components: { default: StatusView, detail: UpdateDetail } },
      { path: '/:p(.*)*', component: { template: '<div />' } },
    ],
  })
  await router.push(DRAWER)
  const pinia = createPinia()
  setActivePinia(pinia)
  mount(Shell, { attachTo: document.body, global: { plugins: [pinia, router] } })
  await flushPromises()
  const job = useFirmwareJobStore()
  const start = vi.spyOn(job, 'start').mockResolvedValue(true)
  return { job, start }
}

const drawer = () => document.querySelector<HTMLElement>('.detail-drawer')!
const text = () => drawer().textContent?.replace(/\s+/g, ' ') ?? ''
const button = (label: string) =>
  [...drawer().querySelectorAll('button')].find((b) => b.textContent?.trim() === label)
async function press(label: string) {
  button(label)!.click()
  await flushPromises()
}
const tables = () =>
  [...drawer().querySelectorAll('table')].map((table) => ({
    caption: table.querySelector('caption')?.textContent?.trim(),
    rows: [...table.querySelectorAll('tbody tr')].map((tr) =>
      [...tr.querySelectorAll('th, td')].map((c) => c.textContent?.trim())
    ),
  }))

describe('Updates / Status / update drawer', () => {
  it("sums up the update in its own words, not the firewall's", async () => {
    await open()
    expect(drawer().querySelector('.detail-drawer h2')?.textContent?.trim()).toBe('Firmware update')
    expect(text()).toContain('An update to 26.7.8 is available.')
    expect(text()).toContain(
      '2 packages to update, 1 to install, 0 to remove. The total download size is 12.4 MiB.'
    )
    expect(text()).not.toContain('There are 3 updates available')
  })

  it('counts reinstalls and downgrades only when there are some', async () => {
    const pkg = { name: 'x', version: '1', current_version: '2', new_version: '1' }
    await open({
      ...updates,
      new_packages: [],
      reinstall_packages: [{ ...pkg, name: 'r' }],
      downgrade_packages: [{ ...pkg, name: 'd' }],
      remove_packages: [{ ...pkg, name: 'gone' }],
      upgrade_packages: [{ ...pkg, name: 'curl' }],
    })
    expect(text()).toContain(
      '1 package to update, 0 to install, 1 to remove, 1 to reinstall, 1 to downgrade.'
    )
  })

  it('leaves out a download size that is not known', async () => {
    await open({ ...updates, download_size: undefined })
    expect(text()).not.toContain('download size')
  })

  it('says only that updates are available when the product is not among them', async () => {
    await open({ ...updates, all_packages: [] })
    expect(text()).toContain('Updates are available.')
    expect(button('Update')).toBeDefined()
  })

  it('lists the changes by kind, with None for a version that is not there', async () => {
    await open()
    expect(tables()).toEqual([
      {
        caption: 'Updated packages',
        rows: [
          ['curl', '8.17.0', '8.17.1'],
          ['opnsense', '26.7.7', '26.7.8'],
        ],
      },
      { caption: 'New packages', rows: [['py313-babel', 'None', '2.19.0']] },
    ])
    const headers = [...drawer().querySelectorAll('thead th')].slice(0, 3)
    expect(headers.map((th) => [th.textContent?.trim(), th.getAttribute('scope')])).toEqual([
      ['Package name', 'col'],
      ['Current version', 'col'],
      ['New version', 'col'],
    ])
    expect(drawer().querySelector('tbody th')?.getAttribute('scope')).toBe('row')
  })

  it('closes every group at first, and opens one from its heading', async () => {
    await open()
    const toggles = [...drawer().querySelectorAll<HTMLButtonElement>('h3 > button')].slice(1)
    expect(toggles.map((b) => [b.textContent?.trim(), b.getAttribute('aria-expanded')])).toEqual([
      ['Updated packages', 'false'],
      ['New packages', 'false'],
    ])
    const region = document.getElementById(toggles[0]!.getAttribute('aria-controls')!)!
    expect(region.querySelector('table')).not.toBeNull()
    expect(region.classList.contains('show')).toBe(false)
    toggles[0]!.click()
    await flushPromises()
    expect(toggles[0]!.getAttribute('aria-expanded')).toBe('true')
    expect(toggles[0]!.querySelector('svg')).not.toBeNull()
  })

  it('shows the details of a package in a popover, read when it first opens', async () => {
    vi.mocked(postJson).mockResolvedValue({ details: 'Command line tool and library' })
    await open()
    expect(postJson).not.toHaveBeenCalled()
    const name = [...drawer().querySelectorAll<HTMLButtonElement>('tbody th button')].find(
      (b) => b.textContent?.trim() === 'curl'
    )!
    name.focus()
    await flushPromises()
    await vi.waitFor(() =>
      expect(document.querySelector('.package-details')?.textContent).toContain(
        'Command line tool and library'
      )
    )
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/firmware/details/{package}',
      {},
      { package: 'curl' }
    )
  })

  describe('release notes', () => {
    const notesToggle = () =>
      [...drawer().querySelectorAll<HTMLButtonElement>('h3 > button')].find((b) =>
        b.textContent?.includes('Release notes')
      )

    it('reads the notes of the release when they are first opened, as safe HTML', async () => {
      vi.mocked(postJson).mockResolvedValue({
        status: 'ok',
        version: '26.7.8',
        date: 'October 30, 2026',
        html: '<p>Hello</p><ul><li>fix<a href="https://example.org/1" onclick="x()">1</a></li></ul><script>alert(1)</script><img src="x" onerror="y()">',
      })
      await open()
      const toggle = notesToggle()!
      expect(toggle.textContent?.trim()).toBe('Release notes for 26.7.8')
      // Above the package tables, closed, and not read yet.
      expect(toggle.getAttribute('aria-expanded')).toBe('false')
      expect(
        toggle.compareDocumentPosition(drawer().querySelector('table')!) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).not.toBe(0)
      expect(postJson).not.toHaveBeenCalled()
      toggle.click()
      await flushPromises()
      expect(postJson).toHaveBeenCalledExactlyOnceWith(
        '/core/firmware/changelog/{version}',
        {},
        { version: '26.7.8' }
      )
      const notes = drawer().querySelector('.release-notes')!
      expect(notes.querySelector('li')?.textContent).toBe('fix1')
      expect(notes.querySelector('script, img, [onclick], [onerror]')).toBeNull()
      const link = notes.querySelector('a')!
      expect(link.getAttribute('href')).toBe('https://example.org/1')
      expect(link.getAttribute('target')).toBe('_blank')
      expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    })

    it('says when the firewall has no notes', async () => {
      vi.mocked(postJson).mockResolvedValue({ status: 'failure' })
      await open()
      notesToggle()!.click()
      await flushPromises()
      expect(text()).toContain('There are no release notes for this version.')
    })

    it('shows the notes of the release that a patch patches', async () => {
      // 26.1.2 is a release the firewall lists; its patch has no notes of its own.
      await open({
        ...updates,
        all_packages: {
          ...updates.all_packages,
          opnsense: { ...updates.all_packages.opnsense, new: '26.1.2p1' },
        },
      })
      expect(notesToggle()!.textContent?.trim()).toBe('Release notes for 26.1.2')
    })
  })

  it('keeps the update and shows no alert of its own when a read of the result fails', async () => {
    const { job } = await open()
    vi.mocked(getJson).mockImplementation(async (path) => {
      if ((path as string) === '/core/firmware/status') throw new Error('offline')
      return answers[path as string] ?? { status: 'ready', log: '' }
    })
    job.action = 'update'
    job.status = 'running'
    job.log = 'Starting web GUI...done.'
    await flushPromises()
    const { useFirmwareStatusStore } = await import('../../stores/firmwareStatus')
    await useFirmwareStatusStore().load()
    await flushPromises()
    expect(drawer().querySelector('.v-alert.text-error')).toBeNull()
    expect(text()).not.toContain('Retry')
    expect(text()).toContain('An update to 26.7.8 is available.')
    expect(drawer().querySelector('pre')?.textContent).toContain('Starting web GUI...done.')
  })

  it('shows the reboot after the update in a modal that cannot be closed, not in the drawer', async () => {
    const { job } = await open()
    job.action = 'update'
    job.status = 'rebooting'
    job.log = '***REBOOT***'
    await flushPromises()
    const reboot = () =>
      [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].find((m) =>
        m.querySelector('.v-progress-linear')
      )
    await vi.waitFor(() => expect(reboot()).toBeDefined())
    const modal = reboot()!
    expect(modal.querySelector('[role="status"]')?.textContent?.trim()).toBe(
      'The firewall is rebooting. This can take several minutes.'
    )
    expect(modal.querySelector('.v-progress-linear')).not.toBeNull()
    expect(modal.querySelectorAll('button')).toHaveLength(0)
    // Said for screen readers only in the drawer: the modal shows it.
    const line = [...drawer().querySelectorAll('[role="status"]')].find((p) =>
      p.textContent?.includes('The firewall is rebooting')
    )!
    expect(line.classList).toContain('d-sr-only')
    job.status = 'rebooted'
    await flushPromises()
    await vi.waitFor(() => expect(reboot()?.checkVisibility() ?? false).toBe(false))
  })

  it('shows placeholders, not a spinner, while the result is read', async () => {
    let answer: (value: unknown) => void = () => {}
    vi.mocked(getJson).mockImplementation((path) =>
      (path as string) === '/core/firmware/status'
        ? new Promise((resolve) => (answer = resolve))
        : Promise.resolve(answers[path as string] ?? { status: 'ready', log: '' })
    )
    await open()
    expect(drawer().querySelectorAll('.v-skeleton-loader').length).toBeGreaterThan(0)
    expect(drawer().querySelector('.v-progress-circular')).toBeNull()
    expect(drawer().querySelector('.d-sr-only[role="status"]')?.textContent).toBe('Loading…')
    answer(updates)
    await flushPromises()
    expect(drawer().querySelector('.v-skeleton-loader')).toBeNull()
    expect(text()).toContain('An update to 26.7.8 is available.')
  })

  it('warns of the reboot below the changes, and puts the install button last', async () => {
    await open()
    const warning = drawer().querySelector('.v-alert.text-warning')!
    expect(warning.textContent).toContain('This update requires a reboot.')
    const table = drawer().querySelector('table')!
    const install = button('Update to 26.7.8')!
    expect(table.compareDocumentPosition(warning) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0)
    expect(warning.compareDocumentPosition(install) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0)
  })

  it('does not warn of a reboot that the update does not need', async () => {
    await open({ ...updates, status_reboot: '0' })
    expect(text()).not.toContain('This update requires a reboot.')
  })

  it('updates at once when no reboot is needed, and stays open', async () => {
    const { start } = await open({ ...updates, status_reboot: '0' })
    await press('Update to 26.7.8')
    expect(start).toHaveBeenCalledExactlyOnceWith('update')
    expect(router.currentRoute.value.path).toBe(DRAWER)
  })

  it('shows the output of the update under its button, disabled without a spinner', async () => {
    const { job } = await open()
    job.action = 'update'
    job.status = 'running'
    job.log = 'Fetching base-26.7.8-amd64.txz: done'
    await flushPromises()
    const install = button('Update to 26.7.8')!
    expect(install.disabled).toBe(true)
    expect(install.querySelector('.v-progress-circular')).toBeNull()
    expect(drawer().querySelector('.opacity-50')).toBeNull()
    const output = drawer().querySelector('pre')!
    expect(output.textContent).toContain('Fetching base-26.7.8-amd64.txz: done')
    expect(install.compareDocumentPosition(output) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0)
  })

  it('leaves the output of a check to the tab', async () => {
    const { job } = await open()
    job.action = 'check'
    job.status = 'done'
    job.log = 'Your packages are up to date.'
    await flushPromises()
    expect(drawer().querySelector('section.d-sr-only pre')).not.toBeNull()
  })

  it('asks first when the update reboots the firewall', async () => {
    const { start } = await open()
    await press('Update to 26.7.8')
    expect(start).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain(
      'The firewall will reboot directly after this firmware update.'
    )
    ;[...document.querySelectorAll('button')]
      .find((b) => b.textContent?.trim() === 'Proceed')!
      .click()
    await flushPromises()
    expect(start).toHaveBeenCalledExactlyOnceWith('update')
  })

  it('stays open when the job was refused', async () => {
    const { start } = await open({ ...updates, status_reboot: '0' })
    start.mockResolvedValue(false)
    await press('Update to 26.7.8')
    expect(router.currentRoute.value.path).toBe(DRAWER)
  })

  it('keeps the button, disabled, while a job runs', async () => {
    const { job, start } = await open({ ...updates, status_reboot: '0' })
    job.status = 'running'
    await flushPromises()
    expect(button('Update to 26.7.8')!.disabled).toBe(true)
    await press('Update to 26.7.8')
    expect(start).not.toHaveBeenCalled()
  })

  it('shows an upgrade with its sets and instructions, and always asks', async () => {
    const { start } = await open({
      ...updates,
      status: 'upgrade',
      upgrade_major_version: '27.1',
      upgrade_major_message: '<p>Read the notes first.</p>',
      upgrade_sets: [
        { name: 'base', current_version: '26.7.7', new_version: '27.1', repository: 'OPNsense' },
      ],
    })
    expect(drawer().querySelector('.detail-drawer h2')?.textContent?.trim()).toBe(
      'Firmware upgrade'
    )
    expect(text()).toContain('An upgrade to 27.1 is available.')
    expect(text()).toContain('Upgrade instructions')
    expect(text()).toContain('Read the notes first.')
    expect(tables()).toEqual([{ caption: 'Updated packages', rows: [['base', '26.7.7', '27.1']] }])
    await press('Upgrade to 27.1')
    expect(start).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('reboot multiple times for this upgrade')
  })

  describe('after an update that ended well', () => {
    const current = { ...none, product: { ...none.product, product_check: { last_check: 'now' } } }

    async function updated() {
      const opened = await open({ ...updates, status_reboot: '0' })
      const { job } = opened
      job.action = 'update'
      job.status = 'running'
      job.log = 'Nothing to do.\n***DONE***'
      await flushPromises()
      answers['/core/firmware/status'] = current
      job.status = 'done'
      await flushPromises()
      return opened
    }

    it('says so under the output, and that the system is up to date', async () => {
      await updated()
      expect(text()).not.toContain('The last check found nothing to install.')
      const output = drawer().querySelector('pre')!
      const finished = [...drawer().querySelectorAll('p')].find(
        (p) => p.textContent?.trim() === 'The update finished successfully.'
      )!
      expect(output.compareDocumentPosition(finished) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(
        0
      )
      expect(finished.nextElementSibling?.textContent?.trim()).toBe('The system is up to date.')
      expect(drawer().querySelector('.text-success')).not.toBeNull()
    })

    it('says that the system is up to date when the update installed the version offered', async () => {
      const { job } = await open({ ...updates, status_reboot: '0' })
      vi.mocked(job.start).mockImplementation(async () => {
        job.action = 'update'
        job.status = 'running'
        return true
      })
      await press('Update to 26.7.8')
      // The firewall has deleted the check result: the status says nothing was checked.
      answers['/core/firmware/status'] = none
      answers['/core/firmware/info'] = { ...info, product_version: '26.7.8' }
      job.status = 'done'
      await useFirmwareInfoStore().reload()
      await flushPromises()
      expect(text()).toContain('The update finished successfully.')
      expect(text()).toContain('The system is up to date.')
    })

    it('does not say so when another version is installed', async () => {
      const { job } = await open({ ...updates, status_reboot: '0' })
      vi.mocked(job.start).mockImplementation(async () => {
        job.action = 'update'
        job.status = 'running'
        return true
      })
      await press('Update to 26.7.8')
      answers['/core/firmware/status'] = none
      job.status = 'done'
      await useFirmwareInfoStore().reload()
      await flushPromises()
      expect(text()).toContain('The update finished successfully.')
      expect(text()).not.toContain('The system is up to date.')
    })

    it('says neither after an update that failed', async () => {
      const { job } = await updated()
      job.error = [text_('failed')]
      await flushPromises()
      expect(text()).not.toContain('The update finished successfully.')
    })
  })

  it('says so when the last check found nothing to install', async () => {
    await open(none)
    expect(text()).toContain('The last check found nothing to install.')
    expect(drawer().querySelector('table')).toBeNull()
  })
})
