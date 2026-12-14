import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import getFixture from '@/tests/fixtures/settings/core-snapshots-get.json'
import searchFixture from '@/tests/fixtures/settings/core-snapshots-search.json'
import { getJson, postJson, postSearch } from '@/lib/api'
import SnapshotDetail from '../SnapshotDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)
// The first confirmation of a file takes seconds to open on a busy machine.
vi.setConfig({ testTimeout: 30_000 })

const list = '/settings/backup/snapshots'
const other = { ...getFixture, uuid: 'u2', name: 'before-upgrade', active: '-', note: 'Old' }
const row = searchFixture.rows[0]!
let supported: boolean

beforeEach(() => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  supported = true
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path, params) => {
      if (path === '/core/snapshots/is_supported') return { supported }
      if (path === '/core/snapshots/get') return { name: '20261210091400', uuid: '', note: '' }
      return (
        [getFixture, other].find(({ uuid }) => uuid === params?.uuid) ?? {
          name: '20261210091400',
          uuid: '',
          note: '',
        }
      )
    })
  vi.mocked(postSearch)
    .mockReset()
    .mockResolvedValue({ rows: [row] })
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok', result: 'done' })
})

async function openDrawer(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: list, component: { template: '<div />' } },
      { path: `${list}/create`, component: SnapshotDetail },
      { path: `${list}/edit/:id`, component: SnapshotDetail, props: true },
    ],
  })
  await router.push(path)
  mount(defineComponent({ render: () => h(RouterView) }), {
    attachTo: document.body,
    global: { plugins: [router, createBootstrap()] },
  })
  await flushPromises()
  return router
}

const drawer = () => document.querySelector<HTMLElement>('.detail-drawer')!
const title = () => drawer().querySelector('.offcanvas-title')?.textContent
const field = <E extends HTMLInputElement | HTMLTextAreaElement>(label: string) => {
  const el = [...drawer().querySelectorAll('label')].find((l) => l.textContent === label)
  return document.getElementById(el?.htmlFor ?? '') as E
}
const findButton = (label: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)
const button = (label: string) => {
  const found = findButton(label)
  if (!found) throw new Error(`No button "${label}"`)
  return found
}
const info = () =>
  Object.fromEntries(
    [...drawer().querySelectorAll('dt')].map((dt) => [
      dt.textContent,
      dt.nextElementSibling?.textContent,
    ])
  )

async function type(label: string, value: string) {
  const el = field(label)
  el.value = value
  el.dispatchEvent(new Event('input'))
  await flushPromises()
}
async function submit() {
  drawer()
    .querySelector('form')!
    .dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}
/** Presses the button and waits until its confirmation has opened. */
async function ask(label: string) {
  button(label).click()
  await vi.waitFor(() => expect(button(label).getAttribute('aria-expanded')).toBe('true'), {
    timeout: 20_000,
  })
}

describe('SnapshotDetail: a snapshot that is not active', () => {
  it('shows its values', async () => {
    await openDrawer(`${list}/edit/u2`)
    expect(title()).toBe('before-upgrade')
    expect(field('Name').value).toBe('before-upgrade')
    expect(field('Note').value).toBe('Old')
    expect(info()).toMatchObject({ Active: 'Not active', Mountpoint: '/', Size: '1.27G' })
    expect(info().Created).toMatch(/Mar 25, 2026/)
    expect(drawer().textContent).toContain('Activate or remove')
  })

  it('saves the name and the note, then closes', async () => {
    const router = await openDrawer(`${list}/edit/u2`)
    await type('Note', 'New note')
    await submit()
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/snapshots/set/{uuid}',
      { name: 'before-upgrade', note: 'New note' },
      { uuid: 'u2' }
    )
    expect(router.currentRoute.value.path).toBe(list)
  })

  it('shows why the name was rejected', async () => {
    vi.mocked(postJson).mockResolvedValue({
      status: 'failed',
      validations: { name: 'Invalid name specified' },
    })
    const router = await openDrawer(`${list}/edit/u2`)
    await type('Name', 'a b')
    await submit()
    expect(router.currentRoute.value.path).toBe(`${list}/edit/u2`)
    expect(field('Name').getAttribute('aria-invalid')).toBe('true')
    const error = document.getElementById(field('Name').getAttribute('aria-describedby')!)
    expect(error?.textContent).toContain('Invalid name specified')
  })

  it('is removed once confirmed', async () => {
    const router = await openDrawer(`${list}/edit/u2`)
    await ask('Remove snapshot')
    expect(document.body.textContent).toContain('Remove "before-upgrade"?')
    expect(document.body.textContent).toContain('This action is not reversible.')
    expect(postJson).not.toHaveBeenCalled()

    button('Proceed').click()
    await flushPromises()
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/snapshots/del/{uuid}',
      {},
      { uuid: 'u2' }
    )
    expect(router.currentRoute.value.path).toBe(list)
  })

  it('stays when its removal is cancelled', async () => {
    await openDrawer(`${list}/edit/u2`)
    await ask('Remove snapshot')
    // The drawer has a Cancel too.
    const cancel = [
      ...document.querySelectorAll<HTMLButtonElement>('.confirm-popover button'),
    ].find((b) => b.textContent?.trim() === 'Cancel')
    cancel!.click()
    await flushPromises()
    expect(postJson).not.toHaveBeenCalled()
  })

  it('says why it was not removed, and stays open', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'failed', result: 'dataset is busy' })
    const router = await openDrawer(`${list}/edit/u2`)
    await ask('Remove snapshot')
    button('Proceed').click()
    await flushPromises()
    const alerts = [...drawer().querySelectorAll('section [role=alert]')].map(
      (el) => el.textContent
    )
    expect(alerts).toContain('Could not remove the snapshot. dataset is busy')
    expect(router.currentRoute.value.path).toBe(`${list}/edit/u2`)
  })

  it('is activated once confirmed; the drawer stays, with the edits', async () => {
    const router = await openDrawer(`${list}/edit/u2`)
    await type('Note', 'Half written')
    vi.mocked(postSearch).mockResolvedValue({ rows: [{ ...other, active: 'R' }] })
    await ask('Activate on reboot')
    expect(document.body.textContent).toContain('Activate "before-upgrade"?')
    expect(document.body.textContent).toContain(
      'The firewall boots into this snapshot on its next reboot, with the configuration that the snapshot holds.'
    )
    expect(postJson).not.toHaveBeenCalled()

    button('Activate').click()
    await flushPromises()
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/snapshots/activate/{uuid}',
      {},
      { uuid: 'u2' }
    )
    expect(router.currentRoute.value.path).toBe(`${list}/edit/u2`)
    expect(info().Active).toBe('On reboot')
    expect(field('Note').value).toBe('Half written')
    expect(findButton('Activate on reboot')).toBeUndefined()
  })

  it('says why it was not activated, and can still be removed', async () => {
    vi.mocked(postJson).mockResolvedValueOnce({ status: 'failed', result: 'dataset is busy' })
    await openDrawer(`${list}/edit/u2`)
    await ask('Activate on reboot')
    button('Activate').click()
    await flushPromises()
    const alerts = [...drawer().querySelectorAll('section [role=alert]')].map(
      (el) => el.textContent
    )
    expect(alerts).toContain('Could not activate the snapshot. dataset is busy')

    expect(button('Remove snapshot').hasAttribute('disabled')).toBe(false)
    await ask('Remove snapshot')
    button('Proceed').click()
    await flushPromises()
    expect(postJson).toHaveBeenLastCalledWith('/core/snapshots/del/{uuid}', {}, { uuid: 'u2' })
  })

  it('cannot be removed while it is being activated', async () => {
    vi.mocked(postJson).mockReturnValue(new Promise(() => {}))
    await openDrawer(`${list}/edit/u2`)
    await ask('Activate on reboot')
    button('Activate').click()
    await flushPromises()
    expect(button('Remove snapshot').hasAttribute('disabled')).toBe(true)
  })
})

describe('SnapshotDetail: the active snapshot', () => {
  it('cannot be removed, and says so', async () => {
    await openDrawer(`${list}/edit/${getFixture.uuid}`)
    expect(info().Active).toBe('Now, on reboot')
    expect(drawer().textContent).toContain('The active snapshot cannot be removed.')
    expect(findButton('Activate on reboot')).toBeUndefined()

    const remove = button('Remove snapshot')
    expect(remove.hasAttribute('disabled')).toBe(true)
    remove.click()
    await flushPromises()
    expect(document.body.textContent).not.toContain('Remove "default"?')
    expect(postJson).not.toHaveBeenCalled()
  })
})

describe('SnapshotDetail: while another snapshot is the one for the next reboot', () => {
  /** Opens the snapshot u2 with this value of `active`, in the list too. */
  async function openActive(active: string) {
    const record = { ...other, active }
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/core/snapshots/is_supported' ? { supported } : record
    )
    vi.mocked(postSearch).mockResolvedValue({ rows: [record] })
    await openDrawer(`${list}/edit/u2`)
  }

  it('lets the running one be activated again, but not removed', async () => {
    await openActive('N')
    expect(info().Active).toBe('Now')
    expect(drawer().textContent).toContain('Activate or remove')
    expect(drawer().textContent).toContain('The active snapshot cannot be removed.')
    expect(button('Remove snapshot').hasAttribute('disabled')).toBe(true)
    expect(button('Activate on reboot').getAttribute('aria-disabled')).toBeNull()

    await ask('Activate on reboot')
    vi.mocked(postSearch).mockResolvedValue({ rows: [{ ...other, active: 'NR' }] })
    button('Activate').click()
    await flushPromises()
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/snapshots/activate/{uuid}',
      {},
      { uuid: 'u2' }
    )
    expect(info().Active).toBe('Now, on reboot')
    expect(findButton('Activate on reboot')).toBeUndefined()
  })

  it('offers neither for that one', async () => {
    await openActive('R')
    expect(findButton('Activate on reboot')).toBeUndefined()
    expect(button('Remove snapshot').hasAttribute('disabled')).toBe(true)
  })
})

describe('SnapshotDetail: a new snapshot', () => {
  it('asks for a name and a note only', async () => {
    const router = await openDrawer(`${list}/create`)
    expect(title()).toBe('Add snapshot')
    expect(field('Name').value).toBe('20261210091400')
    expect(drawer().querySelector('dl')).toBeNull()
    expect(findButton('Remove snapshot')).toBeUndefined()
    expect(findButton('Activate on reboot')).toBeUndefined()

    await type('Name', 'fresh')
    await submit()
    expect(postJson).toHaveBeenCalledExactlyOnceWith('/core/snapshots/add', {
      name: 'fresh',
      note: '',
    })
    expect(router.currentRoute.value.path).toBe(list)
  })
})

describe('SnapshotDetail: a new snapshot on an older release, which proposes no note', () => {
  it('loads and saves', async () => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/core/snapshots/is_supported' ? { supported } : { name: '20261210091400', uuid: '' }
    )
    const router = await openDrawer(`${list}/create`)
    expect(field('Name').value).toBe('20261210091400')
    expect(field('Note').value).toBe('')

    await submit()
    expect(postJson).toHaveBeenCalledExactlyOnceWith('/core/snapshots/add', {
      name: '20261210091400',
      note: '',
    })
    expect(router.currentRoute.value.path).toBe(list)
  })
})

describe('SnapshotDetail: nothing to edit', () => {
  it('explains that the firewall does not use ZFS', async () => {
    supported = false
    await openDrawer(`${list}/create`)
    expect(title()).toBe('Add snapshot')
    expect(drawer().querySelector('[role=alert]')?.textContent).toContain('need a ZFS file system')
    expect(drawer().querySelector('form')).toBeNull()
    expect(findButton('Save')).toBeUndefined()
    expect(getJson).toHaveBeenCalledExactlyOnceWith('/core/snapshots/is_supported')
  })

  it('says that a snapshot does not exist', async () => {
    await openDrawer(`${list}/edit/gone`)
    expect(drawer().querySelector('[role=alert]')?.textContent).toContain(
      'This entry was not found.'
    )
    expect(findButton('Save')).toBeUndefined()
  })
})
