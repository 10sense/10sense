import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { downloadFile, downloadFailure } from '@/lib/download'
import { actionSlice, listSlice } from '@/store/slices'
import { msg, type Message } from '@shared/i18n/message'
import {
  BackupDiffSchema,
  BackupListSchema,
  BackupResultSchema,
  type BackupRow,
} from '@shared/zod/settings/backup/history.dto'

export interface Backup {
  /** The file name. */
  id: string
  time: Date
  user: string
  change: string
  /** Bytes. */
  size: number
}

/** The firewall's own backups: there is no other provider in the core. */
const host = 'this'

const toBackup = ({ id, time, username, description, filesize }: BackupRow): Backup => ({
  id,
  time: new Date(time * 1000),
  user: username,
  change: description,
  size: filesize,
})

const entities: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#039;': "'",
}

/**
 * Undoes upstream's `htmlspecialchars` (ENT_QUOTES): exactly its five entities, in
 * one pass so that "&amp;lt;" becomes "&lt;". It is text, not markup: it is only
 * ever shown as text.
 */
export const unescapeDiff = (line: string) =>
  line.replace(/&(?:amp|lt|gt|quot|#039);/g, (entity) => entities[entity] ?? entity)

/**
 * Why a backup was not reverted or removed; undefined when it was. Upstream
 * answers `status` only.
 */
function refusal(answer: unknown, done: string): Message[] | undefined {
  const { status } = BackupResultSchema.parse(answer)
  if (status === done) return undefined
  return status === 'not_found' ? [msg('settings.backup.history.errors.not_found')] : []
}

/**
 * The configuration backups of this firewall (OPNsense\Core\Api\BackupController).
 *
 * A configuration holds secrets (passwords, keys), and so does a diff of two.
 * Neither is kept here: `diff` hands its lines to the caller, a download goes
 * straight to a file, and nothing is logged.
 *
 * Upstream bug: `revert_backup` answers "reverted" even when `restoreBackup` could
 * not load the file (it returns false and restores the previous configuration).
 */
export const useBackupHistoryStore = defineStore('settings/backup-history', () => {
  /** The list has loaded at least once. */
  const isLoaded = ref(false)
  const list = listSlice<Backup>({
    loadFailed: msg('settings.backup.history.errors.load'),
    async fetch() {
      const { items } = BackupListSchema.parse(
        await getJson('/core/backup/backups/{host}', { host })
      )
      isLoaded.value = true
      // Upstream sorts newest first; the screen relies on it for "the newest".
      return items.map(toBackup).sort((a, b) => b.time.getTime() - a.time.getTime())
    },
  })

  /**
   * What changed from `older` to `newer` (file names), as the lines of a unified
   * diff. Empty when they do not differ, and also when upstream cannot find
   * one of the files.
   */
  async function diff(newer: string, older: string): Promise<string[]> {
    // Upstream's first file is the new one: it runs `diff -u backup2 backup1`.
    const { items } = BackupDiffSchema.parse(
      await getJson('/core/backup/diff/{host}/{backup1}/{backup2}', {
        host,
        backup1: newer,
        backup2: older,
      })
    )
    return items.map(unescapeDiff)
  }

  const download = actionSlice<[id: string]>({
    failed: msg('settings.backup.history.errors.download'),
    failure: downloadFailure,
    run: (backup) =>
      downloadFile(
        '/core/backup/download/{host}/{backup}',
        { host, backup },
        { fallbackName: backup }
      ),
  })

  /** Replaces the configuration in use; no service is reloaded. `date` is for the messages. */
  const reversion = actionSlice<[id: string, date: Date]>({
    failed: msg('settings.backup.history.errors.revert'),
    done: (_, time) => msg('settings.backup.history.notify.reverted', { time }),
    async run(backup) {
      const reasons = refusal(
        await postJson('/core/backup/revert_backup/{backup}', {}, { backup }),
        'reverted'
      )
      // The revert is saved as a new backup, and is now the newest.
      await list.load()
      return reasons
    },
  })

  const removal = actionSlice<[id: string, date: Date]>({
    failed: msg('settings.backup.history.errors.remove'),
    done: (_, time) => msg('settings.backup.history.notify.removed', { time }),
    async run(backup) {
      const reasons = refusal(
        await postJson('/core/backup/delete_backup/{backup}', {}, { backup }),
        'deleted'
      )
      await list.load()
      return reasons
    },
  })

  return { isLoaded, list, diff, download, reversion, removal }
})
