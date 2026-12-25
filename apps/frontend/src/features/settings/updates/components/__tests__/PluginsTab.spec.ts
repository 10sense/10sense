import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { AxiosError, type AxiosResponse } from 'axios'
import { getJson, postJson } from '@/lib/api'
import { chooseAt, optionLabels } from '@/tests/select'
import fixture from '@/tests/fixtures/settings/core-firmware-info-plugins.handmade.json'
import detailsFixture from '@/tests/fixtures/settings/core-firmware-details.json'
import PluginsView from '../../views/PluginsView.vue'
import { useFirmwareInfoStore } from '../../stores/firmwareInfo'
import { useFirmwareJobStore } from '../../stores/job'
import PluginDetail from '../PluginDetail.vue'
import { recordToasts, restoreConnection } from '@/tests/toasts'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const LIST = '/settings/updates/plugins'

const httpError = (status: number) =>
  new AxiosError('no', String(status), undefined, undefined, { status, data: '' } as AxiosResponse)

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => (resolve = res))
  return { promise, resolve }
}

// The tab and its drawer, as the shell shows them.
const Shell = defineComponent({
  render: () => [h('main', h(RouterView)), h(RouterView, { name: 'detail' })],
})
let router: Router

async function open(path: string) {
  const components = { default: PluginsView }
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: LIST, components },
      {
        path: `${LIST}/edit/:id`,
        components: { ...components, detail: PluginDetail },
        props: { detail: true },
      },
      { path: '/:p(.*)*', component: { template: '<div />' } },
    ],
  })
  await router.push(path)
  const pinia = createPinia()
  setActivePinia(pinia)
  const wrapper = mount(Shell, {
    attachTo: document.body,
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return { wrapper, job: useFirmwareJobStore() }
}

/** The tab's notice of a failed load: the job panel keeps an alert of its own, empty at rest. */
const loadError = (wrapper: ReturnType<typeof mount>) =>
  wrapper
    .findAll('main [role="alert"]')
    .find((el) => el.text().includes('Could not load the package information.'))
const drawer = () => document.querySelector<HTMLElement>('.route-drawer')!
const title = () => drawer().querySelector('.route-drawer h2')?.textContent?.trim()
const buttonIn = (root: ParentNode, name: string) =>
  [...root.querySelectorAll('button, a.v-btn')].find((b) => b.textContent?.trim() === name) as
    | HTMLElement
    | undefined
const button = (name: string) => buttonIn(drawer(), name)
const mainButton = (name: string) => buttonIn(document.querySelector('main')!, name)
/** The plugin's details, under its name. */
const details = () => drawer().querySelector('.plugin-details')
const cards = () =>
  [...drawer().querySelectorAll('.section-card')].map((c) =>
    c.querySelector('h3, legend')?.textContent?.trim()
  )
const popover = () => document.querySelector('.confirm-popover')
const proceed = (label: string) =>
  [...popover()!.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!
const rows = (wrapper: ReturnType<typeof mount>) =>
  wrapper.findAll('main tbody tr').map((tr) => tr.findAll('th, td').map((c) => c.text()))
const info = (name: string) =>
  [...drawer().querySelectorAll('dt')].find((dt) => dt.textContent === name)?.nextElementSibling
    ?.textContent

/** The state badge after the plugin's name and version. */
const badge = () => drawer().querySelector('.section-card h3 .v-chip')?.textContent?.trim()

const nothingRuns = { status: 'ready', log: '' }
const answer = (infoAnswer: unknown) => (path: string) =>
  Promise.resolve(path === '/core/firmware/info' ? infoAnswer : nothingRuns)

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson).mockReset().mockImplementation(answer(fixture))
  vi.mocked(postJson).mockReset().mockResolvedValue(detailsFixture)
})

describe('plugins tab', () => {
  it('lists every plugin, installed or not, and marks the installed ones', async () => {
    const { wrapper } = await open(LIST)
    expect(wrapper.get('main caption').text()).toBe('Plugins')
    // The column names are for screen readers only.
    const headers = wrapper.findAll('main th[scope=col]')
    expect(headers.map((th) => th.text())).toEqual(['Name', 'Description', 'Version'])
    expect(headers.every((th) => th.classes('d-sr-only'))).toBe(true)
    expect(rows(wrapper).map(([name, , version]) => [name, version])).toEqual([
      ['os-frr', 'N/A'],
      ['os-restored', '1.1'],
      ['os-restored-vendor', '1.1'],
      ['os-misconfigured', '1.2'],
      ['os-orphan', '1.0'],
      ['os-wireguard', '2.6'],
      ['os-acme-client', '4.10'],
      ['os-sample-vendor', '1.0'],
    ])
    expect(rows(wrapper)[5]![1]).toBe('WireGuard VPN')
    // Installed: a check mark that says so, and the name in bold.
    const marked = wrapper
      .findAll('main tbody th')
      .map((th) => [
        th.find('[role=img][aria-label]').exists()
          ? th.get('[role=img][aria-label]').attributes('aria-label')
          : null,
        th.classes('font-weight-regular'),
      ])
    expect(marked).toEqual([
      [null, true],
      [null, true],
      [null, true],
      ['Installed', false],
      ['Installed', false],
      ['Installed', false],
      [null, true],
      [null, true],
    ])
    expect(wrapper.findAll('main tbody a')[5]!.attributes('href')).toBe(`${LIST}/edit/os-wireguard`)
  })

  it('has no Save, and a job panel that is always there', async () => {
    const { wrapper } = await open(LIST)
    expect(mainButton('Save')).toBeUndefined()
    expect(wrapper.find('main section').exists()).toBe(true)
  })

  it('asks the firewall once, however often the tab opens', async () => {
    const { wrapper } = await open(LIST)
    await router.push(`${LIST}/edit/os-wireguard`)
    await flushPromises()
    // The tab goes and comes back: it is mounted again.
    await router.push('/elsewhere')
    await flushPromises()
    expect(wrapper.find('main table').exists()).toBe(false)
    await router.push(LIST)
    await flushPromises()
    expect(wrapper.findAll('main tbody tr')).toHaveLength(8)
    expect(vi.mocked(getJson).mock.calls.filter(([p]) => p === '/core/firmware/info')).toHaveLength(
      1
    )
  })

  it('reports why the list could not be loaded, and loads it again when the firewall answers', async () => {
    const { errors } = recordToasts()
    let failed = false
    vi.mocked(getJson).mockImplementation((path) => {
      if (path !== '/core/firmware/info') return Promise.resolve(nothingRuns)
      if (failed) return Promise.resolve(fixture)
      failed = true
      return Promise.reject(httpError(500))
    })
    const { wrapper } = await open(LIST)
    await vi.waitFor(() => expect(loadError(wrapper)).toBeDefined())
    expect(errors()).toEqual([])
    expect(wrapper.text()).not.toContain('No plugins were found.')
    expect(wrapper.find('main table').exists()).toBe(false)
    restoreConnection()
    await flushPromises()
    expect(loadError(wrapper)).toBeUndefined()
    expect(wrapper.findAll('main tbody tr')).toHaveLength(8)
  })

  it('loads a failed list again with Retry', async () => {
    let failed = false
    vi.mocked(getJson).mockImplementation((path) => {
      if (path !== '/core/firmware/info') return Promise.resolve(nothingRuns)
      if (failed) return Promise.resolve(fixture)
      failed = true
      return Promise.reject(httpError(500))
    })
    const { wrapper } = await open(LIST)
    await vi.waitFor(() => expect(loadError(wrapper)).toBeDefined())
    const retry = loadError(wrapper)!
      .findAll('button')
      .find((b) => b.text() === 'Retry')!
    await retry.trigger('click')
    await flushPromises()
    expect(loadError(wrapper)).toBeUndefined()
    expect(wrapper.findAll('main tbody tr')).toHaveLength(8)
  })

  it('shows the job that runs', async () => {
    const { wrapper, job } = await open(LIST)
    job.status = 'running'
    job.title = { key: 'settings.updates.job.titles.other' }
    await flushPromises()
    expect(wrapper.get('main section').text()).toContain('Firmware job')
  })
})

describe('plugin filter bar', () => {
  /** The options of a select of the bar, as it lists them. */
  const labels = (wrapper: ReturnType<typeof mount>, id: string) =>
    optionLabels(wrapper.get(`#${id}`).element)
  const choose = (wrapper: ReturnType<typeof mount>, id: string, index: number) =>
    chooseAt(wrapper.get(`#${id}`).element, index)
  const names = (wrapper: ReturnType<typeof mount>) => rows(wrapper).map(([name]) => name)

  it('has the search first, then the tier and whether a plugin is installed, with counts', async () => {
    const { wrapper } = await open(LIST)
    const bar = wrapper.get('main input[type=search]').element.closest('.d-flex')!
    expect(bar.querySelector('input')).toBe(wrapper.get('main input[type=search]').element)
    expect(wrapper.get('main input[type=search]').attributes('placeholder')).toBe('Search')
    expect(wrapper.findAll('main label').map((l) => l.text())).toEqual(['Tier', 'Installed'])
    expect(document.querySelector('aside')).toBeNull()
    expect(labels(wrapper, 'plugin-tier')).toEqual([
      'All tiers (8)',
      'Tier 1 (1)',
      'Tier 2 (1)',
      'Tier 3 (1)',
      'Tier 4 (4)',
      'No tier (1)',
    ])
    expect(labels(wrapper, 'plugin-installed')).toEqual([
      'All (8)',
      'Installed (3)',
      'Not installed (5)',
    ])
  })

  it('filters the list by tier, by the empty tier, and by installed', async () => {
    const { wrapper } = await open(LIST)
    await choose(wrapper, 'plugin-tier', 4)
    expect(names(wrapper)).toEqual([
      'os-frr',
      'os-restored-vendor',
      'os-orphan',
      'os-sample-vendor',
    ])
    await choose(wrapper, 'plugin-installed', 2)
    expect(names(wrapper)).toEqual(['os-frr', 'os-restored-vendor', 'os-sample-vendor'])
    await choose(wrapper, 'plugin-tier', 5)
    expect(wrapper.get('main').text()).toContain('No plugins match the filters.')
    await choose(wrapper, 'plugin-tier', 0)
    await choose(wrapper, 'plugin-installed', 0)
    expect(wrapper.findAll('main tbody tr')).toHaveLength(8)
  })

  it('searches every word, and counts what the search leaves', async () => {
    const { wrapper } = await open(LIST)
    await wrapper.get('main input[type=search]').setValue('OS-FRR')
    expect(names(wrapper)).toEqual(['os-frr'])
    expect(labels(wrapper, 'plugin-installed')[0]).toBe('All (1)')
    // Both words, anywhere: in the name or in the comment.
    await wrapper.get('main input[type=search]').setValue('vendor sample')
    expect(names(wrapper)).toEqual(['os-restored-vendor', 'os-sample-vendor'])
  })

  it('clears the filters and the search with one button', async () => {
    const { wrapper } = await open(LIST)
    const clear = () => wrapper.findAll('main button').find((b) => b.text() === 'Clear filters')!
    expect(clear().attributes('disabled')).toBeDefined()
    await choose(wrapper, 'plugin-tier', 1)
    await wrapper.get('main input[type=search]').setValue('os')
    expect(wrapper.findAll('main tbody tr')).toHaveLength(1)
    await clear().trigger('click')
    expect(wrapper.findAll('main tbody tr')).toHaveLength(8)
    expect((wrapper.get('main input[type=search]').element as HTMLInputElement).value).toBe('')
  })
})

describe('conflicts', () => {
  it('tells about the conflicts, and offers the resolver and the reset', async () => {
    await open(LIST)
    const notice = document.querySelector('main .v-alert.text-warning')!
    expect(notice.textContent).toContain(
      'Some plugins are configured but not installed, or installed but not configured.'
    )
    expect(buttonIn(notice, 'Run the automatic resolver')).toBeDefined()
    expect(buttonIn(notice, 'Reset all local conflicts')).toBeDefined()
  })

  it('offers the resolver only when a plugin is missing: it installs', async () => {
    await open(LIST)
    const rowsWithoutMissing = fixture.plugin.filter(
      ({ installed, configured }) => installed === '1' || configured === '0'
    )
    const info = useFirmwareInfoStore()
    vi.mocked(getJson).mockImplementation(answer({ ...fixture, plugin: rowsWithoutMissing }))
    await info.reload()
    await flushPromises()
    expect(mainButton('Run the automatic resolver')).toBeUndefined()
    expect(mainButton('Reset all local conflicts')).toBeDefined()
  })

  it('says nothing without a conflict', async () => {
    vi.mocked(getJson).mockImplementation(
      answer({ ...fixture, plugin: fixture.plugin.filter(({ name }) => name === 'os-wireguard') })
    )
    await open(LIST)
    expect(document.querySelector('main .v-alert.text-warning')).toBeNull()
  })

  it('runs the resolver only after a confirmation', async () => {
    const { job } = await open(LIST)
    const start = vi.spyOn(job, 'start').mockResolvedValue(true)
    mainButton('Run the automatic resolver')!.click()
    await vi.waitFor(() => expect(popover()).not.toBeNull())
    expect(popover()!.querySelector('strong')?.textContent).toBe('Run the automatic resolver?')
    expect(popover()!.textContent).toContain('Nothing happens if the firewall')
    expect(start).not.toHaveBeenCalled()
    proceed('Run the resolver').click()
    await vi.waitFor(() => expect(start).toHaveBeenCalledExactlyOnceWith('sync_plugins'))
  })

  it('resets the conflicts only after a confirmation', async () => {
    const { job } = await open(LIST)
    const start = vi.spyOn(job, 'start').mockResolvedValue(true)
    mainButton('Reset all local conflicts')!.click()
    await vi.waitFor(() => expect(popover()).not.toBeNull())
    expect(popover()!.textContent).toContain('Nothing is installed or removed.')
    expect(popover()!.textContent).toContain('release type')
    expect(start).not.toHaveBeenCalled()
    proceed('Reset').click()
    await vi.waitFor(() => expect(start).toHaveBeenCalledExactlyOnceWith('resync_plugins'))
  })

  it('blocks both, and says why, while a job runs', async () => {
    const { job } = await open(LIST)
    const start = vi.spyOn(job, 'start')
    job.status = 'running'
    await flushPromises()
    expect(document.querySelector('main .v-alert.text-info')?.textContent).toContain(
      'Plugin actions are disabled while a firmware job is running.'
    )
    for (const name of ['Run the automatic resolver', 'Reset all local conflicts']) {
      expect(mainButton(name)!.hasAttribute('disabled')).toBe(true)
      mainButton(name)!.click()
    }
    await flushPromises()
    expect(popover()).toBeNull()
    expect(start).not.toHaveBeenCalled()
  })

  it('shows the button that was pressed at work, and releases it when the job ends', async () => {
    const { job } = await open(LIST)
    vi.spyOn(job, 'start').mockImplementation(() => {
      job.status = 'starting'
      return Promise.resolve(true)
    })
    // While loading, the button shows "Loading…" instead of its label.
    const reset = mainButton('Reset all local conflicts')!
    reset.click()
    await vi.waitFor(() => expect(popover()).not.toBeNull())
    proceed('Reset').click()
    await vi.waitFor(() => expect(reset.querySelector('[role=progressbar]')).not.toBeNull())
    expect(
      mainButton('Run the automatic resolver')!.querySelector('.v-progress-circular')
    ).toBeNull()
    expect(mainButton('Run the automatic resolver')!.hasAttribute('disabled')).toBe(true)
    job.status = 'done'
    await flushPromises()
    expect(reset.querySelector('[role=progressbar]')).toBeNull()
    expect(reset.hasAttribute('disabled')).toBe(false)
  })

  it('does not stay pressed when the job was not started', async () => {
    const { job } = await open(LIST)
    vi.spyOn(job, 'start').mockResolvedValue(false)
    mainButton('Reset all local conflicts')!.click()
    await vi.waitFor(() => expect(popover()).not.toBeNull())
    proceed('Reset').click()
    await flushPromises()
    expect(
      mainButton('Reset all local conflicts')!.querySelector('.v-progress-circular')
    ).toBeNull()
  })

  it('does not call the list a conflict-free one before the firewall answered', async () => {
    const list = deferred<unknown>()
    vi.mocked(getJson).mockImplementation((path) =>
      path === '/core/firmware/info' ? list.promise : Promise.resolve(nothingRuns)
    )
    await open(LIST)
    expect(document.querySelector('main .v-alert')).toBeNull()
    expect(document.querySelector('main')?.textContent).not.toContain('No plugins were found.')
  })
})

describe('no update check yet', () => {
  const none = {
    ...fixture,
    plugin: fixture.plugin.map((row) => ({ ...row, provided: '0' })),
  }

  it('says so when no repository offers a plugin, and offers the check', async () => {
    vi.mocked(getJson).mockImplementation(answer(none))
    await open(LIST)
    const notice = document.querySelector('main .v-alert:not([class*=text-])')!
    expect(notice.textContent).toContain('Check for updates to view available plugins.')
    expect(buttonIn(notice, 'Check for updates')).toBeDefined()
  })

  it('does not say it when a repository offers one', async () => {
    await open(LIST)
    expect(document.querySelector('main .v-alert:not([class*=text-])')).toBeNull()
  })

  it('does not start a check by itself, only on the button', async () => {
    vi.mocked(getJson).mockImplementation(answer(none))
    const { job } = await open(LIST)
    const start = vi.spyOn(job, 'start').mockResolvedValue(true)
    expect(start).not.toHaveBeenCalled()
    expect(postJson).not.toHaveBeenCalled()
    mainButton('Check for updates')!.click()
    await flushPromises()
    expect(popover()).toBeNull()
    expect(start).toHaveBeenCalledExactlyOnceWith('check')
  })

  it('blocks the check while a job runs', async () => {
    vi.mocked(getJson).mockImplementation(answer(none))
    const { job } = await open(LIST)
    const start = vi.spyOn(job, 'start')
    job.status = 'running'
    await flushPromises()
    expect(mainButton('Check for updates')!.hasAttribute('disabled')).toBe(true)
    mainButton('Check for updates')!.click()
    await flushPromises()
    expect(start).not.toHaveBeenCalled()
  })

  it('says that the firewall lists no plugin at all when it does not', async () => {
    vi.mocked(getJson).mockImplementation(answer({ ...fixture, plugin: [] }))
    const { wrapper } = await open(LIST)
    expect(wrapper.get('main').text()).toContain('No plugins were found.')
    expect(wrapper.find('main table').exists()).toBe(false)
    expect(document.querySelector('main .v-alert:not([class*=text-])')).not.toBeNull()
  })
})

describe('plugin drawer', () => {
  it('shows the plugin, its details and Remove for an installed plugin', async () => {
    await open(`${LIST}/edit/os-wireguard`)
    expect(title()).toBe('Plugin')
    expect(cards()).toEqual(['os-wireguard 2.6 Installed'])
    expect([...drawer().querySelectorAll('dt, dd')].map((e) => e.textContent)).toEqual([
      'Size',
      '310KiB',
      'Tier',
      '2',
      'Repository',
      'OPNsense',
    ])
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/firmware/details/{package}',
      {},
      { package: 'os-wireguard' }
    )
    expect(details()?.textContent?.trim()).toBe(detailsFixture.details.trim())
    expect(drawer().querySelector('pre')).toBeNull()
    expect(button('Install plugin')).toBeUndefined()
    expect(drawer().querySelector('.route-drawer-footer')?.textContent?.trim()).toBe('Close')
    expect([...button('Uninstall')!.classList]).toEqual(
      expect.arrayContaining(['v-btn--variant-outlined', 'text-error'])
    )
    expect(drawer().querySelectorAll('.section-card')).toHaveLength(1)
  })

  it('shows Install for a plugin that is not installed', async () => {
    await open(`${LIST}/edit/os-acme-client`)
    expect(cards()).toEqual(['os-acme-client 4.10 Not installed'])
    expect(badge()).toBe('Not installed')
    expect(button('Uninstall')).toBeUndefined()
  })

  it.each([
    ['os-frr', 'Missing: configured, but not installed'],
    ['os-misconfigured', 'Misconfigured: installed, but not configured'],
    ['os-orphan', 'Orphaned: installed, but no longer offered by a repository'],
  ])('says what is the matter with %s', async (name, status) => {
    await open(`${LIST}/edit/${name}`)
    expect(badge()).toBe(status)
  })

  it('says that a plugin has no tier when the firewall gave none', async () => {
    await open(`${LIST}/edit/os-misconfigured`)
    expect(info('Tier')).toBe('None')
  })

  it('waits for the list when opened by its URL', async () => {
    const list = deferred<unknown>()
    vi.mocked(getJson).mockImplementation((path) =>
      path === '/core/firmware/info' ? list.promise : Promise.resolve(nothingRuns)
    )
    await open(`${LIST}/edit/os-wireguard`)
    expect(drawer().textContent).toContain('Loading')
    expect(cards()).toEqual([])
    expect(postJson).not.toHaveBeenCalled()
    list.resolve(fixture)
    await flushPromises()
    expect(cards()).toHaveLength(1)
  })

  it('says that a plugin that is not in the list is not there', async () => {
    await open(`${LIST}/edit/os-nonesuch`)
    expect(drawer().textContent).toContain('This entry was not found.')
    expect(cards()).toEqual([])
    expect(postJson).not.toHaveBeenCalled()
  })

  it('leaves a failed list to the page, and shows the plugin once it loads again', async () => {
    const { errors } = recordToasts()
    let failed = false
    vi.mocked(getJson).mockImplementation((path) => {
      if (path !== '/core/firmware/info') return Promise.resolve(nothingRuns)
      if (failed) return Promise.resolve(fixture)
      failed = true
      return Promise.reject(httpError(500))
    })
    const { wrapper } = await open(`${LIST}/edit/os-wireguard`)
    await vi.waitFor(() => expect(loadError(wrapper)).toBeDefined())
    expect(drawer().textContent).not.toContain('Could not load the package information.')
    expect(drawer().querySelector('[role="alert"]')?.textContent).toContain(
      'This entry could not be loaded.'
    )
    expect(drawer().textContent).not.toContain('This entry was not found.')
    expect(cards()).toEqual([])
    expect(errors()).toEqual([])
    restoreConnection()
    await flushPromises()
    expect(cards()[0]?.startsWith('os-wireguard ')).toBe(true)
  })

  it('shows the details as text, whatever they hold', async () => {
    vi.mocked(postJson).mockResolvedValue({ details: '<img src=x onerror=alert(1)>\nLine two' })
    await open(`${LIST}/edit/os-wireguard`)
    expect(details()!.textContent?.trim()).toBe('<img src=x onerror=alert(1)>\nLine two')
    expect(details()!.querySelector('img')).toBeNull()
  })

  it('says that the firewall has no details', async () => {
    vi.mocked(postJson).mockResolvedValue([])
    await open(`${LIST}/edit/os-frr`)
    expect(drawer().textContent).toContain('Plugin details are not available.')
    expect(details()).toBeNull()
  })

  it('stays whole when the details cannot be loaded, and loads them again', async () => {
    const { errors } = recordToasts()
    vi.mocked(postJson).mockRejectedValueOnce(httpError(500))
    await open(`${LIST}/edit/os-acme-client`)
    expect(errors().join()).toContain('Could not load the plugin details.')
    expect(drawer().textContent).not.toContain('Could not load the plugin details.')
    expect(cards()).toEqual(['os-acme-client 4.10 Not installed'])
    expect(button('Install plugin')).toBeDefined()
    restoreConnection()
    await flushPromises()
    expect(details()?.textContent?.trim()).toBe(detailsFixture.details.trim())
  })

  it('shows another plugin when another row is opened', async () => {
    vi.mocked(postJson)
      .mockResolvedValueOnce({ details: 'one' })
      .mockResolvedValueOnce({ details: 'two' })
    await open(`${LIST}/edit/os-wireguard`)
    await router.push(`${LIST}/edit/os-acme-client`)
    await flushPromises()
    expect(cards()[0]?.startsWith('os-acme-client ')).toBe(true)
    expect(details()?.textContent?.trim()).toBe('two')
  })

  it('does not call a plugin orphaned when no repository offers anything', async () => {
    vi.mocked(getJson).mockImplementation(
      answer({ ...fixture, plugin: fixture.plugin.map((row) => ({ ...row, provided: '0' })) })
    )
    await open(`${LIST}/edit/os-orphan`)
    expect(badge()).toBe('Installed')
  })

  it('asks before it installs a plugin whose origin is not known, and says so', async () => {
    const { job } = await open(`${LIST}/edit/os-frr`)
    const start = vi.spyOn(job, 'start').mockResolvedValue(true)
    button('Install plugin')!.click()
    await vi.waitFor(() => expect(popover()).not.toBeNull())
    expect(popover()!.querySelector('strong')?.textContent).toBe('Third party software')
    expect(popover()!.textContent).toContain('so its origin is unknown')
    expect(start).not.toHaveBeenCalled()
    proceed('Install').click()
    await vi.waitFor(() => expect(start).toHaveBeenCalledExactlyOnceWith('install', 'os-frr'))
  })

  it.each(['os-restored-vendor', 'os-sample-vendor'])(
    'asks before it installs %s of a vendor that a repository offers',
    async (name) => {
      await open(`${LIST}/edit/${name}`)
      button('Install plugin')!.click()
      await vi.waitFor(() => expect(popover()).not.toBeNull())
      expect(popover()!.textContent).toContain('external vendor')
    }
  )

  it('asks nothing for a plugin of OPNsense that was configured and is offered', async () => {
    const { job } = await open(`${LIST}/edit/os-restored`)
    const start = vi.spyOn(job, 'start').mockResolvedValue(true)
    button('Install plugin')!.click()
    await flushPromises()
    expect(popover()).toBeNull()
    expect(start).toHaveBeenCalledExactlyOnceWith('install', 'os-restored')
  })

  it('turns Install into Remove when the list says so, and Remove asks', async () => {
    const { job } = await open(`${LIST}/edit/os-sample-vendor`)
    const before = button('Install plugin')!
    const start = vi.spyOn(job, 'start').mockResolvedValue(true)
    const installed = fixture.plugin.map((row) =>
      row.name === 'os-sample-vendor' ? { ...row, installed: '1', configured: '1' } : row
    )
    vi.mocked(getJson).mockImplementation(answer({ ...fixture, plugin: installed }))
    await useFirmwareInfoStore().reload()
    await flushPromises()
    expect(before.isConnected).toBe(false)
    // A press on what took the place of Install does not remove at once.
    button('Uninstall')!.click()
    await vi.waitFor(() => expect(popover()).not.toBeNull())
    expect(start).not.toHaveBeenCalled()
  })

  it('does not act on, or read the details of, a plugin whose name the firewall would change', async () => {
    const odd = { ...fixture.plugin[0]!, name: 'os-odd+' }
    vi.mocked(getJson).mockImplementation(answer({ ...fixture, plugin: [...fixture.plugin, odd] }))
    const { job } = await open(`${LIST}/edit/os-odd%2B`)
    const start = vi.spyOn(job, 'start')
    expect(cards()[0]?.startsWith('os-odd+ ')).toBe(true)
    expect(postJson).not.toHaveBeenCalled()
    expect(drawer().textContent).toContain('The details of a plugin with this name cannot be read.')
    expect(drawer().textContent).toContain('The firewall cannot manage this plugin')
    expect(button('Install plugin')!.hasAttribute('disabled')).toBe(true)
    button('Install plugin')!.click()
    await flushPromises()
    expect(popover()).toBeNull()
    expect(start).not.toHaveBeenCalled()
  })

  it('installs a plugin of OPNsense without asking', async () => {
    const { job } = await open(`${LIST}/edit/os-acme-client`)
    const start = vi.spyOn(job, 'start').mockResolvedValue(true)
    button('Install plugin')!.click()
    await flushPromises()
    expect(popover()).toBeNull()
    expect(start).toHaveBeenCalledExactlyOnceWith('install', 'os-acme-client')
  })

  it('asks before it installs a plugin of a third party', async () => {
    const { job } = await open(`${LIST}/edit/os-sample-vendor`)
    const start = vi.spyOn(job, 'start').mockResolvedValue(true)
    button('Install plugin')!.click()
    await vi.waitFor(() => expect(popover()).not.toBeNull())
    expect(popover()!.querySelector('strong')?.textContent).toBe('Third party software')
    expect(popover()!.textContent).toContain(
      'This software package is provided by an external vendor. For more information, contact the author.'
    )
    expect(start).not.toHaveBeenCalled()
    proceed('Install').click()
    await vi.waitFor(() =>
      expect(start).toHaveBeenCalledExactlyOnceWith('install', 'os-sample-vendor')
    )
  })

  it('removes a plugin only after a confirmation', async () => {
    const { job } = await open(`${LIST}/edit/os-wireguard`)
    const start = vi.spyOn(job, 'start').mockResolvedValue(true)
    button('Uninstall')!.click()
    await vi.waitFor(() => expect(popover()).not.toBeNull())
    expect(popover()!.querySelector('strong')?.textContent).toBe('Uninstall os-wireguard?')
    expect(popover()!.textContent).toContain('depend on it')
    expect(start).not.toHaveBeenCalled()
    proceed('Proceed').click()
    await vi.waitFor(() => expect(start).toHaveBeenCalledExactlyOnceWith('remove', 'os-wireguard'))
  })

  it('blocks the action, without a notice, while a job runs', async () => {
    const { job } = await open(`${LIST}/edit/os-wireguard`)
    const start = vi.spyOn(job, 'start')
    job.status = 'running'
    await flushPromises()
    expect(drawer().querySelector('.v-alert')).toBeNull()
    expect(button('Uninstall')!.hasAttribute('disabled')).toBe(true)
    button('Uninstall')!.click()
    await flushPromises()
    expect(popover()).toBeNull()
    expect(start).not.toHaveBeenCalled()
  })

  it('blocks the action while the list is read again after a job', async () => {
    const { job } = await open(`${LIST}/edit/os-wireguard`)
    const start = vi.spyOn(job, 'start')
    const again = deferred<unknown>()
    vi.mocked(getJson).mockImplementation((path) =>
      path === '/core/firmware/info' ? again.promise : Promise.resolve(nothingRuns)
    )
    void useFirmwareInfoStore().reload()
    await flushPromises()
    expect(drawer().querySelector('.v-alert')).toBeNull()
    button('Uninstall')!.click()
    await flushPromises()
    expect(start).not.toHaveBeenCalled()
    again.resolve(fixture)
    await flushPromises()
    expect(button('Uninstall')!.hasAttribute('disabled')).toBe(false)
  })

  it('shows Uninstall at work while its job runs, and shows Install after the job on what the firewall says', async () => {
    const { job } = await open(`${LIST}/edit/os-wireguard`)
    vi.spyOn(job, 'start').mockImplementation(() => {
      job.status = 'starting'
      return Promise.resolve(true)
    })
    const uninstall = button('Uninstall')!
    uninstall.click()
    await vi.waitFor(() => expect(popover()).not.toBeNull())
    proceed('Proceed').click()
    await vi.waitFor(() => expect(uninstall.hasAttribute('disabled')).toBe(true))
    // At work like the package buttons: busy, with a spinner.
    expect(uninstall.querySelector('[role=progressbar]')).not.toBeNull()
    expect(uninstall.getAttribute('aria-busy')).toBe('true')
    // `done` is not success: the card changes only when the list says so.
    job.status = 'done'
    await flushPromises()
    expect(button('Uninstall')!.hasAttribute('disabled')).toBe(false)
    expect(cards()).toEqual(['os-wireguard 2.6 Installed'])
    const removed = fixture.plugin.map((row) =>
      row.name === 'os-wireguard' ? { ...row, installed: '0' } : row
    )
    vi.mocked(getJson).mockImplementation(answer({ ...fixture, plugin: removed }))
    await useFirmwareInfoStore().reload()
    await flushPromises()
    // Still configured, so the firewall now calls it missing.
    expect(cards()).toEqual(['os-wireguard 2.6 Missing: configured, but not installed'])
  })

  it('closes the drawer when an install has ended and the list says it is installed', async () => {
    const { job } = await open(`${LIST}/edit/os-acme-client`)
    vi.spyOn(job, 'start').mockImplementation(() => {
      job.status = 'starting'
      return Promise.resolve(true)
    })
    button('Install plugin')!.click()
    await flushPromises()
    const installed = fixture.plugin.map((row) =>
      row.name === 'os-acme-client' ? { ...row, installed: '1' } : row
    )
    vi.mocked(getJson).mockImplementation(answer({ ...fixture, plugin: installed }))
    const reload = useFirmwareInfoStore().reload()
    job.status = 'done'
    await reload
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(LIST)
  })

  it('closes the drawer when an uninstall has ended and the list says it is gone', async () => {
    const { job } = await open(`${LIST}/edit/os-wireguard`)
    vi.spyOn(job, 'start').mockImplementation(() => {
      job.status = 'starting'
      return Promise.resolve(true)
    })
    button('Uninstall')!.click()
    await vi.waitFor(() => expect(popover()).not.toBeNull())
    proceed('Proceed').click()
    await vi.waitFor(() => expect(job.start).toHaveBeenCalled())
    const removed = fixture.plugin.map((row) =>
      row.name === 'os-wireguard' ? { ...row, installed: '0' } : row
    )
    vi.mocked(getJson).mockImplementation(answer({ ...fixture, plugin: removed }))
    const reload = useFirmwareInfoStore().reload()
    job.status = 'done'
    await reload
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(LIST)
  })

  it('stays open when the install ended but the plugin is not installed', async () => {
    const { job } = await open(`${LIST}/edit/os-acme-client`)
    vi.spyOn(job, 'start').mockImplementation(() => {
      job.status = 'starting'
      return Promise.resolve(true)
    })
    button('Install plugin')!.click()
    await flushPromises()
    job.status = 'done'
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(`${LIST}/edit/os-acme-client`)
  })

  it('does not show the spinner of one plugin on another', async () => {
    const { job } = await open(`${LIST}/edit/os-acme-client`)
    vi.spyOn(job, 'start').mockImplementation(() => {
      job.status = 'running'
      return Promise.resolve(true)
    })
    const install = button('Install plugin')!
    install.click()
    await flushPromises()
    expect(install.querySelector('[role=progressbar]')).not.toBeNull()
    expect(install.getAttribute('aria-busy')).toBe('true')
    await router.push(`${LIST}/edit/os-sample-vendor`)
    await flushPromises()
    expect(button('Install plugin')!.querySelector('.v-progress-circular')).toBeNull()
  })
})
