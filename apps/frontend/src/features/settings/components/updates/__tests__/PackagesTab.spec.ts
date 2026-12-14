import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import { AxiosError, type AxiosResponse } from 'axios'
import { getJson, postJson } from '@/lib/api'
import fixture from '@/tests/fixtures/settings/core-firmware-info.handmade.json'
import PackagesView from '../../../views/updates/PackagesView.vue'
import { useFirmwareInfoStore } from '../../../stores/updates/firmwareInfo'
import { useFirmwareJobStore } from '../../../stores/updates/job'
import PackageDetail from '../PackageDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const LIST = '/settings/updates/packages'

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
  const components = { default: PackagesView }
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: LIST, components },
      {
        path: `${LIST}/edit/:id`,
        components: { ...components, detail: PackageDetail },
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
    global: { plugins: [pinia, router, createBootstrap()] },
  })
  await flushPromises()
  return { wrapper, job: useFirmwareJobStore() }
}

const drawer = () => document.querySelector<HTMLElement>('.offcanvas.detail-drawer')!
const title = () => drawer().querySelector('.offcanvas-title')?.textContent?.trim()
const button = (name: string) =>
  [...drawer().querySelectorAll('button')].find((b) => b.textContent?.trim() === name)
const cards = () =>
  [...drawer().querySelectorAll('.settings-card')].map((c) =>
    c.querySelector('h2, legend')?.textContent?.trim()
  )
const popover = () => document.querySelector('.popover')
/** The text of a list item, without the tooltip that the lock icon keeps in it. */
const ownText = (e: Element) => {
  const copy = e.cloneNode(true) as Element
  copy.querySelectorAll('[role="tooltip"]').forEach((t) => t.remove())
  return copy.textContent?.trim()
}
const lockState = () => drawer().querySelector('.lock-state')?.getAttribute('aria-label')
/** Opens the license section, closed at first, and waits for the license. */
async function openLicense() {
  button('License details')!.click()
  await flushPromises()
}
const proceed = (label: string) =>
  [...popover()!.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!

/** Fails the list once; the job panel's own question is answered. */
function failListOnce(status: number) {
  let failed = false
  vi.mocked(getJson).mockImplementation((path) => {
    if (path !== '/core/firmware/info') return Promise.resolve(nothingRuns)
    if (failed) return Promise.resolve(fixture)
    failed = true
    return Promise.reject(httpError(status))
  })
}

const nothingRuns = { status: 'ready', log: '' }

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation((path) =>
      Promise.resolve(path === '/core/firmware/info' ? fixture : nothingRuns)
    )
  vi.mocked(postJson).mockReset().mockResolvedValue({ license: 'MIT license' })
})

describe('packages tab', () => {
  it('lists the installed packages only', async () => {
    const { wrapper } = await open(LIST)
    expect(wrapper.get('main caption').text()).toBe('Installed packages')
    // The column names are for screen readers only.
    const headers = wrapper.findAll('main th[scope=col]')
    expect(headers.map((th) => th.text())).toEqual(['Name', 'Description', 'Version'])
    expect(headers.every((th) => th.classes('visually-hidden'))).toBe(true)
    const rows = wrapper.findAll('main tbody tr').map((tr) => tr.findAll('th, td'))
    expect(rows.map(([name, , version]) => [name!.text(), version!.text()])).toEqual([
      ['base', '26.1'],
      ['curl', '8.17.0'],
      ['kernel', '26.1'],
      ['libc++', '19.1'],
    ])
    expect(rows[1]![1]!.text()).toBe(
      'Command line tool and library for transferring data with URLs'
    )
    // A padlock after the name of a locked package, which says so.
    expect(
      rows.map(
        ([name]) => name!.element.querySelector('[role=img]')?.getAttribute('aria-label') ?? null
      )
    ).toEqual(['Locked', null, null, null])
    expect(wrapper.get('main tbody th').attributes('scope')).toBe('row')
    expect(wrapper.findAll('main tbody a')[3]!.attributes('href')).toBe(`${LIST}/edit/libc%2B%2B`)
  })

  it('asks the firewall once, however often the tab opens', async () => {
    const { wrapper } = await open(LIST)
    await router.push(`${LIST}/edit/curl`)
    await flushPromises()
    expect(wrapper.findAll('main tbody tr')).toHaveLength(4)
    expect(vi.mocked(getJson).mock.calls.filter(([p]) => p === '/core/firmware/info')).toHaveLength(
      1
    )
  })

  it('has no Save and no buttons, and a job panel that is always there', async () => {
    const { wrapper } = await open(LIST)
    expect(wrapper.findAll('main button')).toEqual([])
    expect(wrapper.find('main section').exists()).toBe(true)
  })

  it('searches from the filter bar above the list', async () => {
    const { wrapper } = await open(LIST)
    const input = wrapper.get('main input[type=search]')
    expect(input.attributes('placeholder')).toBe('Search')
    await input.setValue('transfer')
    expect(wrapper.findAll('main tbody th').map((th) => th.text())).toEqual(['curl'])
    // Not installed: not listed even if it matches.
    await input.setValue('openssl')
    expect(wrapper.get('main').text()).toContain('No packages match the search.')
    await input.setValue('')
    expect(wrapper.findAll('main tbody tr')).toHaveLength(4)
  })

  it('says when the firewall has no installed package', async () => {
    vi.mocked(getJson).mockResolvedValue({ package: [] })
    const { wrapper } = await open(LIST)
    expect(wrapper.get('main').text()).toContain('No packages were found on the system.')
  })

  it('shows why the list could not be loaded, and loads it again', async () => {
    failListOnce(403)
    const { wrapper } = await open(LIST)
    await vi.waitFor(() =>
      expect(wrapper.get('main [role=alert]').text()).toContain(
        'Could not load the package information.'
      )
    )
    expect(wrapper.text()).not.toContain('No packages were found')
    await wrapper.get('main [role=alert] button').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('main tbody tr')).toHaveLength(4)
  })

  it('shows the job that runs', async () => {
    const { wrapper, job } = await open(LIST)
    job.status = 'running'
    job.title = { key: 'settings.updates.job.titles.other' }
    await flushPromises()
    expect(wrapper.get('main section').text()).toContain('Firmware job')
  })
})

describe('package drawer', () => {
  it('shows the package, its license and the actions', async () => {
    await open(`${LIST}/edit/curl`)
    expect(title()).toBe('Package')
    expect(lockState()).toBe('Not locked')
    expect(cards()).toEqual(['curl', 'Actions'])
    expect([...drawer().querySelectorAll('dt, dd')].map(ownText)).toEqual([
      'Name',
      'curl',
      'Version',
      '8.17.0',
      'Size',
      '4.2MiB',
      'Repository',
      'OPNsense',
      'License',
      'MIT',
      'Comment',
      'Command line tool and library for transferring data with URLs',
    ])
    expect(postJson).not.toHaveBeenCalled()
    await openLicense()
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/firmware/license/{package}',
      {},
      { package: 'curl' }
    )
    expect(drawer().querySelector('pre')?.textContent).toBe('MIT license')
    expect(drawer().textContent).toContain('Lock a package to keep updates from changing it.')
    expect(drawer().querySelector('.border-top')?.textContent?.trim()).toBe('Close')
  })

  it('waits for the list when opened by its URL', async () => {
    const list = deferred<unknown>()
    vi.mocked(getJson).mockImplementation((path) =>
      path === '/core/firmware/info' ? list.promise : Promise.resolve(nothingRuns)
    )
    await open(`${LIST}/edit/curl`)
    expect(drawer().textContent).toContain('Loading')
    expect(cards()).toEqual([])
    expect(postJson).not.toHaveBeenCalled()
    list.resolve(fixture)
    await flushPromises()
    expect(cards()).toEqual(['curl', 'Actions'])
  })

  it.each(['nonesuch', 'openssl'])('says that %s is not there', async (name) => {
    await open(`${LIST}/edit/${name}`)
    expect(drawer().textContent).toContain('This entry was not found.')
    expect(cards()).toEqual([])
    expect(postJson).not.toHaveBeenCalled()
  })

  it('shows a failed list, and loads it again', async () => {
    failListOnce(500)
    await open(`${LIST}/edit/curl`)
    await vi.waitFor(() =>
      expect(drawer().textContent).toContain('Could not load the package information.')
    )
    button('Retry')!.click()
    await flushPromises()
    expect(cards()[0]).toBe('curl')
    expect(cards()).toHaveLength(2)
  })

  it('shows the license as text, whatever it holds', async () => {
    vi.mocked(postJson).mockResolvedValue({ license: '<img src=x onerror=alert(1)>\nLine two' })
    await open(`${LIST}/edit/curl`)
    await openLicense()
    const pre = drawer().querySelector('pre')!
    expect(pre.textContent).toBe('<img src=x onerror=alert(1)>\nLine two')
    expect(pre.querySelector('img')).toBeNull()
  })

  it('says that a package has no license file', async () => {
    vi.mocked(postJson).mockResolvedValue([])
    await open(`${LIST}/edit/kernel`)
    await openLicense()
    expect(drawer().textContent).toContain(
      'Sorry, the package does not have an associated license file.'
    )
    expect(drawer().querySelector('pre')).toBeNull()
  })

  it('stays whole when the license cannot be loaded, and loads it again', async () => {
    vi.mocked(postJson).mockRejectedValueOnce(httpError(500))
    await open(`${LIST}/edit/curl`)
    await openLicense()
    expect(drawer().textContent).toContain('Could not load the license.')
    expect(cards()).toEqual(['curl', 'Actions'])
    expect(button('Lock')).toBeDefined()
    button('Retry')!.click()
    await flushPromises()
    expect(drawer().querySelector('pre')?.textContent).toBe('MIT license')
  })

  it('shows another package when another row is opened', async () => {
    vi.mocked(postJson)
      .mockResolvedValueOnce({ license: 'one' })
      .mockResolvedValueOnce({ license: 'two' })
    await open(`${LIST}/edit/curl`)
    await openLicense()
    await router.push(`${LIST}/edit/base`)
    await flushPromises()
    expect(cards()[0]).toBe('base')
    expect(drawer().querySelector('pre')?.textContent).toBe('two')
  })

  it('locks a package, or unlocks it by what the row says, without asking', async () => {
    const { job } = await open(`${LIST}/edit/curl`)
    const start = vi.spyOn(job, 'start').mockResolvedValue(true)
    expect(button('Unlock')).toBeUndefined()
    button('Lock')!.click()
    await flushPromises()
    expect(popover()).toBeNull()
    expect(start).toHaveBeenCalledExactlyOnceWith('lock', 'curl')

    await router.push(`${LIST}/edit/base`)
    await flushPromises()
    expect(lockState()).toBe('Locked: updates will not change this package.')
    expect(drawer().textContent).not.toContain('Lock a package to keep updates from changing it.')
    expect(button('Lock')).toBeUndefined()
    button('Unlock')!.click()
    await flushPromises()
    expect(start).toHaveBeenLastCalledWith('unlock', 'base')
  })

  it('reinstalls a package only after a confirmation', async () => {
    const { job } = await open(`${LIST}/edit/curl`)
    const start = vi.spyOn(job, 'start').mockResolvedValue(true)
    button('Reinstall')!.click()
    await vi.waitFor(() => expect(popover()).not.toBeNull())
    expect(popover()!.querySelector('strong')?.textContent).toBe('Reinstall curl?')
    expect(popover()!.textContent).not.toContain('reboot')
    expect(start).not.toHaveBeenCalled()
    proceed('Reinstall').click()
    await vi.waitFor(() => expect(start).toHaveBeenCalledExactlyOnceWith('reinstall', 'curl'))
  })

  it.each(['base', 'kernel'])('says that reinstalling %s reboots the firewall', async (name) => {
    const { job } = await open(`${LIST}/edit/${name}`)
    const start = vi.spyOn(job, 'start').mockResolvedValue(true)
    button('Reinstall')!.click()
    await vi.waitFor(() => expect(popover()).not.toBeNull())
    expect(popover()!.querySelector('strong')?.textContent).toBe('Reboot required')
    expect(popover()!.textContent).toContain(
      'The firewall will reboot directly after this reinstall.'
    )
    expect(start).not.toHaveBeenCalled()
    proceed('Reinstall and reboot').click()
    await vi.waitFor(() => expect(start).toHaveBeenCalledExactlyOnceWith('reinstall', name))
  })

  it('blocks the actions, without a notice, while a job runs', async () => {
    const { job } = await open(`${LIST}/edit/curl`)
    const start = vi.spyOn(job, 'start')
    job.status = 'running'
    await flushPromises()
    expect(drawer().querySelector('.alert')).toBeNull()
    expect(button('Lock')!.hasAttribute('disabled')).toBe(true)
    expect(button('Reinstall')!.hasAttribute('disabled')).toBe(true)
    button('Lock')!.click()
    button('Reinstall')!.click()
    await flushPromises()
    expect(popover()).toBeNull()
    expect(start).not.toHaveBeenCalled()
  })

  it('shows the button that was pressed at work, and the others blocked', async () => {
    const { job } = await open(`${LIST}/edit/curl`)
    // The job goes on until it is told to end.
    vi.spyOn(job, 'start').mockImplementation(() => {
      job.status = 'starting'
      return Promise.resolve(true)
    })
    // While at work, the button shows "Working…" instead of its label.
    const lock = button('Lock')!
    lock.click()
    await flushPromises()
    expect(lock.querySelector('.spinner-border')).not.toBeNull()
    expect(lock.textContent).toContain('Working…')
    expect(button('Reinstall')!.querySelector('.spinner-border')).toBeNull()
    expect(button('Reinstall')!.hasAttribute('disabled')).toBe(true)
    expect(drawer().querySelector('.alert')).toBeNull()
    // It stays at work while the list is read again after the job.
    const again = deferred<unknown>()
    vi.mocked(getJson).mockImplementation((path) =>
      path === '/core/firmware/info' ? again.promise : Promise.resolve(nothingRuns)
    )
    void useFirmwareInfoStore().reload()
    job.status = 'done'
    await flushPromises()
    expect(lock.querySelector('.spinner-border')).not.toBeNull()
    expect(drawer().querySelector('.alert')).toBeNull()
    again.resolve(fixture)
    await flushPromises()
    expect(lock.querySelector('.spinner-border')).toBeNull()
    expect(lock.hasAttribute('disabled')).toBe(false)
  })

  it('shows Reinstall at work the same way, and Lock blocked', async () => {
    const { job } = await open(`${LIST}/edit/curl`)
    vi.spyOn(job, 'start').mockImplementation(() => {
      job.status = 'starting'
      return Promise.resolve(true)
    })
    button('Reinstall')!.click()
    await vi.waitFor(() => expect(popover()).not.toBeNull())
    proceed('Reinstall').click()
    await flushPromises()
    const reinstall = [...drawer().querySelectorAll('button')].find((b) =>
      b.querySelector('.spinner-border')
    )!
    expect(reinstall.textContent).toContain('Working…')
    expect(button('Lock')!.hasAttribute('disabled')).toBe(true)
    expect(drawer().querySelector('.alert')).toBeNull()
  })

  it('blocks the actions while the list is read again after a job', async () => {
    const { job } = await open(`${LIST}/edit/curl`)
    const start = vi.spyOn(job, 'start')
    const again = deferred<unknown>()
    vi.mocked(getJson).mockImplementation((path) =>
      path === '/core/firmware/info' ? again.promise : Promise.resolve(nothingRuns)
    )
    void useFirmwareInfoStore().reload()
    await flushPromises()
    expect(drawer().querySelector('.alert')).toBeNull()
    expect(button('Lock')!.hasAttribute('disabled')).toBe(true)
    button('Lock')!.click()
    await flushPromises()
    expect(start).not.toHaveBeenCalled()
    again.resolve(fixture)
    await flushPromises()
    expect(button('Lock')!.hasAttribute('disabled')).toBe(false)
  })

  it('shows that a retry loads, and does not ask again for each click', async () => {
    failListOnce(500)
    await open(`${LIST}/edit/curl`)
    await vi.waitFor(() => expect(button('Retry')).toBeDefined())
    const again = deferred<unknown>()
    vi.mocked(getJson).mockImplementation((path) =>
      path === '/core/firmware/info' ? again.promise : Promise.resolve(nothingRuns)
    )
    button('Retry')!.click()
    await flushPromises()
    expect(drawer().textContent).toContain('Loading')
    expect(button('Retry')).toBeUndefined()
    expect(vi.mocked(getJson).mock.calls.filter(([p]) => p === '/core/firmware/info')).toHaveLength(
      2
    )
    again.resolve(fixture)
    await flushPromises()
    expect(cards()[0]).toBe('curl')
  })

  it('does not show the spinner of one package on another', async () => {
    const { job } = await open(`${LIST}/edit/curl`)
    vi.spyOn(job, 'start').mockImplementation(() => {
      job.status = 'running'
      return Promise.resolve(true)
    })
    button('Lock')!.click()
    await flushPromises()
    await router.push(`${LIST}/edit/kernel`)
    await flushPromises()
    expect(button('Lock')!.querySelector('.spinner-border')).toBeNull()
  })

  it('does not act on, or read the license of, a package whose name the firewall would change', async () => {
    const { job } = await open(`${LIST}/edit/libc%2B%2B`)
    const start = vi.spyOn(job, 'start')
    expect(cards()[0]).toBe('libc++')
    await openLicense()
    expect(postJson).not.toHaveBeenCalled()
    expect(drawer().textContent).toContain('cannot manage this package')
    expect(drawer().textContent).toContain('license of a package with this name cannot be read')
    button('Lock')!.click()
    await flushPromises()
    expect(start).not.toHaveBeenCalled()
  })

  it('shows a package that has no size or version', async () => {
    await open(`${LIST}/edit/libc%2B%2B`)
    expect([...drawer().querySelectorAll('dt, dd')].map(ownText).slice(0, 6)).toEqual([
      'Name',
      'libc++',
      'Version',
      '19.1',
      'Size',
      '–',
    ])
  })
})
