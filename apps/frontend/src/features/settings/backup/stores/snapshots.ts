import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, editorSlice, listSlice } from '@/store/slices'
import { msg, text, type Message } from '@shared/i18n/message'
import {
  SnapshotGetSchema,
  SnapshotResultSchema,
  SnapshotRowSchema,
  SnapshotSearchSchema,
  SnapshotSupportSchema,
  type SnapshotRow,
} from '@shared/zod/settings/backup/snapshots.dto'

export interface Snapshot {
  id: string
  name: string
  /** When the firewall uses it: now, on reboot, both or neither. */
  active: Message
  /** In use now or on reboot, so it cannot be removed. */
  isActive: boolean
  /** The firewall boots into it from the next reboot on. Not for "T" (that reboot only). */
  onReboot: boolean
  mountpoint: string
  size: string
  created: Date
}

export interface SnapshotForm {
  name: string
  note: string
}

interface SnapshotRecord {
  /** null for a new one. */
  id: string | null
  /** A new one opens with the name the firewall proposes: it can be saved as it opens. */
  seeded?: boolean
  form: SnapshotForm
  /** As it was when it was opened; null for a new one. */
  snapshot: Snapshot | null
  /** Why there is nothing to edit. */
  unavailable: Message | null
}

const activeMessages: Record<string, Message> = {
  '-': msg('settings.backup.snapshots.active.none'),
  N: msg('settings.backup.snapshots.active.now'),
  R: msg('settings.backup.snapshots.active.reboot'),
  NR: msg('settings.backup.snapshots.active.now_and_reboot'),
}

const toSnapshot = ({ uuid, name, active, mountpoint, size, created }: SnapshotRow): Snapshot => ({
  id: uuid,
  name,
  active: activeMessages[active] ?? text(active),
  isActive: active !== '-',
  onReboot: active.includes('R'),
  mountpoint,
  size,
  created: new Date(created * 1000),
})

/** Why a snapshot was not removed or activated; undefined when it was. */
function refusal(answer: unknown): Message[] | undefined {
  const { status, result } = SnapshotResultSchema.parse(answer)
  if (status === 'ok') return undefined
  return result ? [text(result)] : []
}

/** The answer to a save, in the shape that the editor expects. */
function saveResult(answer: unknown) {
  const { status, result, validations } = SnapshotResultSchema.parse(answer)
  if (status === 'ok') return { result: 'saved' }
  // What `bectl` says is about no field: the editor shows it as a general error.
  return { result: status, validations: validations ?? (result ? { bectl: result } : {}) }
}

/** Snapshots (OPNsense\Core\Api\SnapshotsController). They need a ZFS file system. */
export const useSnapshotsStore = defineStore('settings/snapshots', () => {
  /** Whether the firewall uses ZFS; null until it is known. */
  const supported = ref<boolean | null>(null)
  let check: Promise<boolean> | undefined

  async function askSupport() {
    const answer = SnapshotSupportSchema.parse(await getJson('/core/snapshots/is_supported'))
    supported.value = answer.supported
    return answer.supported
  }

  /**
   * One request for the list and a drawer that load together, and none once the
   * answer was yes. Upstream also says no when its backend is down, so ask again.
   */
  async function isSupported(): Promise<boolean> {
    if (supported.value) return true
    check ??= askSupport().finally(() => (check = undefined))
    return check
  }

  const list = listSlice<Snapshot>({
    loadFailed: msg('settings.backup.snapshots.errors.load'),
    async fetch() {
      if (!(await isSupported())) return []
      const { rows } = SnapshotSearchSchema.parse(await postSearch('/core/snapshots/search'))
      return rows.map(toSnapshot)
    },
  })

  const unavailable = (id: string | undefined, reason: Message): SnapshotRecord => ({
    id: id ?? null,
    form: { name: '', note: '' },
    snapshot: null,
    unavailable: reason,
  })

  const editor = editorSlice<SnapshotForm, SnapshotRecord>({
    errors: {
      load: msg('settings.backup.snapshots.errors.load_one'),
      save: msg('settings.backup.snapshots.errors.save'),
      rejected: msg('settings.backup.snapshots.errors.rejected'),
    },
    notify: {
      created: 'settings.backup.snapshots.notify.created',
      saved: 'settings.backup.snapshots.notify.saved',
    },
    // Upstream names the fields without a prefix.
    prefix: '',
    async read(id) {
      if (!(await isSupported())) {
        return unavailable(id, msg('settings.backup.snapshots.unsupported'))
      }
      const answer = id
        ? await getJson('/core/snapshots/get/{uuid}', { uuid: id })
        : await getJson('/core/snapshots/get')
      const { uuid, name, note } = SnapshotGetSchema.parse(answer)
      if (id && uuid !== id) return unavailable(id, msg('settings.common.drawer.not_found'))
      return {
        id: id ?? null,
        form: { name, note },
        ...(!id && name !== '' && { seeded: true }),
        snapshot: id ? toSnapshot(SnapshotRowSchema.parse(answer)) : null,
        unavailable: null,
      }
    },
    async write({ id }, form) {
      return saveResult(
        id
          ? await postJson('/core/snapshots/set/{uuid}', form, { uuid: id })
          : await postJson('/core/snapshots/add', form)
      )
    },
    describe: (form) => form.name,
    onSaved: () => list.load(),
  })

  /** `name` is for the messages. */
  const removal = actionSlice<[id: string, name: string]>({
    failed: msg('settings.backup.snapshots.errors.remove'),
    done: (_, name) => msg('settings.backup.snapshots.notify.removed', { name }),
    async run(uuid) {
      const reasons = refusal(await postJson('/core/snapshots/del/{uuid}', {}, { uuid }))
      if (reasons) return reasons
      await list.load()
    },
  })

  /** Makes the firewall boot into it on the next reboot. `name` is for the messages. */
  const activation = actionSlice<[id: string, name: string]>({
    failed: msg('settings.backup.snapshots.errors.activate'),
    done: (_, name) => msg('settings.backup.snapshots.notify.activated', { name }),
    async run(uuid) {
      const reasons = refusal(await postJson('/core/snapshots/activate/{uuid}', {}, { uuid }))
      if (reasons) return reasons
      await list.load()
    },
  })

  return { supported, list, editor, removal, activation }
})
