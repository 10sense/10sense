import { chooseAt, chosenIndex, optionLabels } from '@/tests/select'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import backupsFixture from '@/tests/fixtures/settings/core-backup-backups-this.json'
import diffFixture from '@/tests/fixtures/settings/core-backup-diff-this.json'
import { getJson, postJson } from '@/lib/api'
import { downloadFile } from '@/lib/download'
import { recordToasts, restoreConnection } from '@/tests/toasts'
import { useBackupHistoryStore } from '../../../stores/backup/history'
import BackupDetail from '../BackupDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('@/lib/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/download')>()),
  downloadFile: vi.fn(),
}))

enableAutoUnmount(afterEach)
// The first confirmation of a file takes seconds to open on a busy machine.
vi.setConfig({ testTimeout: 30_000 })

const list = '/settings/backup/history'
const [newest, second, third] = backupsFixture.items as [
  (typeof backupsFixture.items)[0],
  (typeof backupsFixture.items)[0],
  (typeof backupsFixture.items)[0],
]
const oldest = backupsFixture.items[backupsFixture.items.length - 1]!

type Deferred = { resolve(value: unknown): void; reject(error: unknown): void }
let diffs: { from: string; to: string; answer: Deferred }[]
let diffAnswer: (from: string, to: string) => Promise<unknown>

beforeEach(() => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  diffs = []
  diffAnswer = async () => diffFixture
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path, params) => {
      if (path === '/core/backup/backups/{host}') return backupsFixture
      return diffAnswer(params!.backup1!, params!.backup2!)
    })
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'reverted' })
  vi.mocked(downloadFile).mockReset().mockResolvedValue(undefined)
})

/** The list is loaded by the page that the drawer opens over. */
let opened = ''
async function openDrawer(id: string) {
  opened = id
  await useBackupHistoryStore().list.load()
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: list, component: { template: '<div />' } },
      { path: `${list}/edit/:id`, component: BackupDetail, props: true },
    ],
  })
  await router.push(`${list}/edit/${id}`)
  mount(defineComponent({ render: () => h(RouterView) }), {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return router
}

const drawer = () => document.querySelector<HTMLElement>('.detail-drawer')!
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
const select = () => document.querySelector<HTMLElement>('#backup-compare')
/** The backups to compare with, in the order of the options: all but the one open. */
const others = () => backupsFixture.items.filter(({ id }) => id !== opened).map(({ id }) => id)
const diffBlock = () => drawer().querySelector<HTMLElement>('pre[role=region]')

/** Presses the button and waits until its confirmation has opened. */
async function ask(label: string) {
  button(label).click()
  await vi.waitFor(() => expect(button(label).getAttribute('aria-expanded')).toBe('true'), {
    timeout: 20_000,
  })
}
async function confirm(label: string) {
  const proceed = [...document.querySelectorAll('.confirm-popover button')].find(
    (b) => b.textContent?.trim() === label
  ) as HTMLElement
  proceed.click()
  await flushPromises()
}
async function choose(value: string) {
  await chooseAt(select(), others().indexOf(value))
}

describe('BackupDetail: a backup that is not the newest', () => {
  it('shows what it is', async () => {
    await openDrawer(second.id)
    expect(drawer().querySelector('.detail-drawer h2')?.textContent).toMatch(/Dec 9, 2026/)
    expect(info()).toMatchObject({
      User: second.username,
      Change: second.description,
      File: second.id,
    })
    expect(info()['Size']).toMatch(/KiB/)
    expect(info()).not.toHaveProperty('In use')
  })

  it('compares with the next older backup at first, newer lines last', async () => {
    await openDrawer(second.id)
    expect(chosenIndex(select())).toBe(others().indexOf(third.id))
    // The firewall reads the first file as the new one.
    expect(getJson).toHaveBeenCalledWith('/core/backup/diff/{host}/{backup1}/{backup2}', {
      host: 'this',
      backup1: second.id,
      backup2: third.id,
    })
    expect(optionLabels(select())).toHaveLength(others().length)
  })

  it('compares from the older to the newer one, also when a newer one is chosen', async () => {
    await openDrawer(second.id)
    await choose(newest.id)
    expect(getJson).toHaveBeenLastCalledWith('/core/backup/diff/{host}/{backup1}/{backup2}', {
      host: 'this',
      backup1: newest.id,
      backup2: second.id,
    })
  })

  it('shows the diff as text with its markup unescaped, never as HTML', async () => {
    await openDrawer(second.id)
    const block = diffBlock()!
    expect(block.getAttribute('aria-label')).toBe('Changes')
    expect(block.getAttribute('tabindex')).toBe('0')
    expect(block.textContent).toContain('-    <time>1796856246.76</time>')
    // The `<revision>` of the file is text, not an element.
    expect(block.querySelector('revision')).toBeNull()
    expect(block.querySelectorAll('.diff-added')).not.toHaveLength(0)
  })

  it('says when there are no differences', async () => {
    diffAnswer = async () => ({ items: [] })
    await openDrawer(second.id)
    expect(drawer().textContent).toContain('There are no differences between the two backups.')
    expect(diffBlock()).toBeNull()
  })

  it('says in a toast when the changes could not be loaded, and tries again when the firewall answers', async () => {
    const { errors } = recordToasts()
    diffAnswer = async () => {
      throw new Error('down')
    }
    await openDrawer(second.id)
    expect(errors().join()).toContain('Could not load the changes.')
    expect(drawer().textContent).not.toContain('Could not load the changes.')
    expect(diffBlock()).toBeNull()
    diffAnswer = async () => diffFixture
    restoreConnection()
    await flushPromises()
    expect(diffBlock()).not.toBeNull()
  })

  it('shows only the answer for the latest choice when switching quickly', async () => {
    const answers = new Map<string, Deferred>()
    diffAnswer = (from, to) =>
      new Promise((resolve, reject) => {
        const answer = { resolve, reject }
        diffs.push({ from, to, answer })
        answers.set(`${from} ${to}`, answer)
      })
    await openDrawer(second.id)
    await choose(newest.id)
    await choose(oldest.id)
    // Answered out of order: the first choice last.
    answers.get(`${second.id} ${oldest.id}`)!.resolve({ items: ['+from the oldest'] })
    await flushPromises()
    answers.get(`${second.id} ${third.id}`)!.resolve({ items: ['+from the third'] })
    // A newer backup is the first of the two, whichever is open.
    answers.get(`${newest.id} ${second.id}`)!.reject(new Error('late'))
    await flushPromises()
    expect(diffBlock()!.textContent).toContain('from the oldest')
    expect(diffBlock()!.textContent).not.toContain('from the third')
    expect(drawer().textContent).not.toContain('Could not load the changes.')
  })

  it('drops the old diff while the new one loads', async () => {
    await openDrawer(second.id)
    diffAnswer = () => new Promise(() => {})
    await choose(newest.id)
    expect(diffBlock()).toBeNull()
  })

  it('downloads the file of the backup', async () => {
    await openDrawer(second.id)
    button('Download this backup').click()
    await flushPromises()
    expect(downloadFile).toHaveBeenCalledWith(
      '/core/backup/download/{host}/{backup}',
      { host: 'this', backup: second.id },
      { fallbackName: second.id }
    )
  })

  it('says when the download failed', async () => {
    vi.mocked(downloadFile).mockRejectedValue(new Error('x'))
    await openDrawer(second.id)
    button('Download this backup').click()
    await vi.waitFor(() => expect(drawer().textContent).toContain('Could not download the backup.'))
  })

  it('reverts after a confirmation that says what happens, and stays open', async () => {
    const router = await openDrawer(second.id)
    await ask('Revert to this configuration')
    expect(document.querySelector('.confirm-popover')!.textContent).toContain(
      'Services keep running with their current settings until they are applied again or the firewall reboots.'
    )
    expect(postJson).not.toHaveBeenCalled()
    await confirm('Revert')
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/backup/revert_backup/{backup}',
      {},
      { backup: second.id }
    )
    expect(router.currentRoute.value.path).toBe(`${list}/edit/${second.id}`)
  })

  it('shows why a revert failed', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'not_found' })
    await openDrawer(second.id)
    await ask('Revert to this configuration')
    await confirm('Revert')
    await vi.waitFor(() =>
      expect(drawer().textContent).toContain(
        'Could not revert to the backup. The firewall does not have this backup.'
      )
    )
  })

  it('removes after a confirmation, then closes and reloads the list', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'deleted' })
    const router = await openDrawer(second.id)
    const loads = vi.mocked(getJson).mock.calls.length
    await ask('Remove this backup')
    expect(postJson).not.toHaveBeenCalled()
    await confirm('Proceed')
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/backup/delete_backup/{backup}',
      {},
      { backup: second.id }
    )
    expect(router.currentRoute.value.path).toBe(list)
    expect(
      vi
        .mocked(getJson)
        .mock.calls.slice(loads)
        .map(([path]) => path)
    ).toContain('/core/backup/backups/{host}')
  })

  it('stays open when the removal failed', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'failed' })
    const router = await openDrawer(second.id)
    await ask('Remove this backup')
    await confirm('Proceed')
    expect(router.currentRoute.value.path).toBe(`${list}/edit/${second.id}`)
    await vi.waitFor(() => expect(drawer().textContent).toContain('Could not remove the backup.'))
  })
})

describe('BackupDetail: the newest backup', () => {
  it('is the configuration in use and cannot be reverted', async () => {
    await openDrawer(newest.id)
    expect(info()['In use']).toBe('This is the current configuration.')
    expect(findButton('Revert to this configuration')).toBeUndefined()
    expect(findButton('Remove this backup')).toBeDefined()
    expect(drawer().textContent).toContain('Remove')
    expect(drawer().textContent).not.toContain('Revert or remove')
  })
})

describe('BackupDetail: the oldest backup', () => {
  it('has nothing to compare with and asks for no diff', async () => {
    await openDrawer(oldest.id)
    expect(drawer().textContent).toContain(
      'This is the oldest backup, so there is nothing to compare it with.'
    )
    expect(select()).toBeNull()
    expect(getJson).not.toHaveBeenCalledWith(
      '/core/backup/diff/{host}/{backup1}/{backup2}',
      expect.anything()
    )
  })
})

describe('BackupDetail: a backup that is not in the list', () => {
  it('says so and offers nothing to do with it', async () => {
    await openDrawer('config-1.xml')
    expect(drawer().textContent).toContain('not found')
    expect(findButton('Remove this backup')).toBeUndefined()
    expect(getJson).not.toHaveBeenCalledWith(
      '/core/backup/diff/{host}/{backup1}/{backup2}',
      expect.anything()
    )
  })
})
