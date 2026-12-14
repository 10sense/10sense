import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { rendered, rendersAs } from '@/tests/messages'
import backupsFixture from '@/tests/fixtures/settings/core-backup-backups-this.json'
import diffFixture from '@/tests/fixtures/settings/core-backup-diff-this.json'
import { getJson, postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { downloadFile } from '@/lib/download'
import { BackupDiffSchema, BackupListSchema } from '@shared/zod/settings/backup/history.dto'
import { unescapeDiff, useBackupHistoryStore } from '../backup/history'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('@/lib/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/download')>()),
  downloadFile: vi.fn(),
}))

const newest = backupsFixture.items[0]!
const toasts: { severity: string; message: unknown }[] = []
const onNotify = (n: (typeof toasts)[number]) => void toasts.push(n)

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(backupsFixture)
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'reverted' })
  vi.mocked(downloadFile).mockReset().mockResolvedValue(undefined)
  toasts.length = 0
  bus.on('notify', onNotify)
})
afterEach(() => bus.off('notify', onNotify))

describe('backup schemas', () => {
  it('parse the captured answers', () => {
    expect(BackupListSchema.parse(backupsFixture).items).toHaveLength(backupsFixture.items.length)
    expect(BackupDiffSchema.parse(diffFixture).items.length).toBeGreaterThan(0)
  })
})

describe('backups: list', () => {
  it('reads the backups of this firewall, newest first, keyed by file name', async () => {
    const store = useBackupHistoryStore()
    await store.list.load()
    expect(getJson).toHaveBeenCalledWith('/core/backup/backups/{host}', { host: 'this' })
    expect(store.list.rows[0]).toEqual({
      id: newest.id,
      time: new Date(1796862816.21 * 1000),
      user: newest.username,
      change: newest.description,
      size: newest.filesize,
    })
    expect(store.isLoaded).toBe(true)
  })

  it('sorts by time even if upstream did not', async () => {
    vi.mocked(getJson).mockResolvedValue({ items: [...backupsFixture.items].reverse() })
    const store = useBackupHistoryStore()
    await store.list.load()
    expect(store.list.rows[0]?.id).toBe(newest.id)
  })

  it('says so when the list cannot be read', async () => {
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    const store = useBackupHistoryStore()
    await store.list.load()
    expect(store.list.error?.[0]).toEqual(rendersAs('Could not load the backups.'))
    expect(store.isLoaded).toBe(false)
  })
})

describe('backups: diff', () => {
  it('asks for the changes from the older to the newer backup, as upstream reads them', async () => {
    vi.mocked(getJson).mockResolvedValue(diffFixture)
    await useBackupHistoryStore().diff('new.xml', 'old.xml')
    expect(getJson).toHaveBeenCalledWith('/core/backup/diff/{host}/{backup1}/{backup2}', {
      host: 'this',
      backup1: 'new.xml',
      backup2: 'old.xml',
    })
  })

  it('gives the lines as text, without upstream escaping', async () => {
    vi.mocked(getJson).mockResolvedValue(diffFixture)
    const lines = await useBackupHistoryStore().diff('a', 'b')
    expect(lines).toContain('-    <time>1796856246.76</time>')
    expect(lines.join('')).not.toContain('&lt;')
  })

  it('undoes exactly the escaping of upstream, once', () => {
    expect(unescapeDiff('&lt;a href=&quot;x&quot;&gt;it&#039;s &amp;amp; &amp;lt;&lt;/a&gt;')).toBe(
      '<a href="x">it\'s &amp; &lt;</a>'
    )
    expect(unescapeDiff('&nbsp; &copy;')).toBe('&nbsp; &copy;')
  })

  it('does not keep the lines', async () => {
    vi.mocked(getJson).mockResolvedValue(diffFixture)
    const store = useBackupHistoryStore()
    await store.diff('a', 'b')
    expect(JSON.stringify(store.$state)).not.toContain('REDACTED')
  })
})

describe('backups: download', () => {
  it('downloads the file of the backup', async () => {
    await expect(useBackupHistoryStore().download.run(newest.id)).resolves.toBe(true)
    expect(downloadFile).toHaveBeenCalledWith(
      '/core/backup/download/{host}/{backup}',
      { host: 'this', backup: newest.id },
      { fallbackName: newest.id }
    )
  })

  it('reports a refused download as that, not as a connection problem', async () => {
    const store = useBackupHistoryStore()
    const detach = store.download.attach()
    vi.mocked(downloadFile).mockRejectedValue(new Error('x'))
    expect(await store.download.run(newest.id)).toBe(false)
    expect(rendered(store.download.error)).toContain('Could not download the backup.')
    detach()
  })
})

describe('backups: revert and remove', () => {
  const time = new Date(1796862816210)

  it('reverts, reloads the list and notifies', async () => {
    const store = useBackupHistoryStore()
    expect(await store.reversion.run(newest.id, time)).toBe(true)
    expect(postJson).toHaveBeenCalledWith(
      '/core/backup/revert_backup/{backup}',
      {},
      { backup: newest.id }
    )
    expect(getJson).toHaveBeenCalledTimes(1)
    expect(toasts).toHaveLength(1)
    expect(toasts[0]?.severity).toBe('success')
  })

  it('removes and reloads the list', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'deleted' })
    const store = useBackupHistoryStore()
    expect(await store.removal.run(newest.id, time)).toBe(true)
    expect(postJson).toHaveBeenCalledWith(
      '/core/backup/delete_backup/{backup}',
      {},
      { backup: newest.id }
    )
    expect(getJson).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['not_found', 'Could not remove the backup. The firewall does not have this backup.'],
    ['failed', 'Could not remove the backup.'],
  ])('fails on "%s"', async (status, text) => {
    vi.mocked(postJson).mockResolvedValue({ status })
    const store = useBackupHistoryStore()
    store.removal.attach()
    expect(await store.removal.run(newest.id, time)).toBe(false)
    expect(rendered(store.removal.error)).toBe(text)
    expect(toasts).toEqual([])
  })

  it('does not take "deleted" for a revert', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'deleted' })
    const store = useBackupHistoryStore()
    store.reversion.attach()
    expect(await store.reversion.run(newest.id, time)).toBe(false)
  })
})
