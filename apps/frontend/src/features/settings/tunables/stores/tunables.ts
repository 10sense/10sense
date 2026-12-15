import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, applySlice, editorSlice, listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { TunableItemSchema, TunableSearchSchema } from '@shared/zod/settings/hardware/tunables.dto'

export interface Tunable {
  id: string
  tunable: string
  /** The value in effect: the default when the tunable has none of its own. */
  value: string
  description: string
  /** Not in the configuration. */
  isSystemDefault: boolean
}

/** The fields of the drawer, and no others: see `editorSlice`. */
export interface TunableForm {
  tunable: string
  value: string
  descr: string
}

/** How a tunable is set. */
export type TunableType = 'runtime' | 'boot_time' | 'read_only' | 'environment'

export interface TunableDetail {
  /** null for a new one. */
  id: string | null
  /** Not in the configuration: saving it adds an entry, and there is none to remove. */
  isSystemDefault: boolean
  type: TunableType
  defaultValue: string
  form: TunableForm
}

/**
 * The id of a system default is the MD5 hash of its name (upstream's
 * TunableField), that of an entry of the configuration a UUID.
 */
const isSystemDefault = (id: string) => /^[0-9a-f]{32}$/.test(id)

// Upstream's page expects "y" for a read-only tunable, but sysctl.py says "r": it
// shows those as "environment" (upstream bug).
const types: Record<string, TunableType | undefined> = {
  w: 'runtime',
  t: 'boot_time',
  r: 'read_only',
}

/** Tunables (OPNsense\Core\Api\TunablesController). */
export const useTunablesStore = defineStore('settings/tunables', () => {
  const list = listSlice<Tunable>({
    loadFailed: msg('settings.hardware.tunables.errors.load'),
    async fetch() {
      const { rows } = TunableSearchSchema.parse(await postSearch('/core/tunables/search_item'))
      return (
        rows
          .map(({ uuid, tunable, value, default_value, descr }) => ({
            id: uuid,
            tunable,
            value: value || default_value,
            description: descr,
            isSystemDefault: isSystemDefault(uuid),
          }))
          // Upstream sorts by a field that does not exist, so in effect by id.
          .sort((a, b) => a.tunable.localeCompare(b.tunable))
      )
    },
  })

  const apply = applySlice({
    applied: 'settings.hardware.tunables.apply.applied',
    id: 'apply:tunables',
    run: () => postJson('/core/tunables/reconfigure'),
    // The rows of system defaults show the values in use.
    afterApply: () => list.load(),
    storageKey: '10sense.settings.tunables.pending',
  })

  async function changed() {
    apply.mark()
    await list.load()
  }

  const editor = editorSlice<TunableForm, TunableDetail>({
    errors: {
      load: msg('settings.hardware.tunables.errors.load_one'),
      save: msg('settings.hardware.tunables.errors.save'),
      rejected: msg('settings.hardware.tunables.errors.rejected'),
    },
    notify: {
      created: 'settings.hardware.tunables.notify.created',
      saved: 'settings.hardware.tunables.notify.saved',
    },
    prefix: 'sysctl',
    async read(id) {
      const { sysctl } = TunableItemSchema.parse(
        id
          ? await getJson('/core/tunables/get_item/{uuid}', { uuid: id })
          : await getJson('/core/tunables/get_item')
      )
      return {
        id: id ?? null,
        isSystemDefault: id !== undefined && isSystemDefault(id),
        type: types[sysctl.type] ?? 'environment',
        defaultValue: sysctl.default_value,
        form: { tunable: sysctl.tunable, value: sysctl.value, descr: sysctl.descr },
      }
    },
    write: ({ id }, form) =>
      id
        ? postJson('/core/tunables/set_item/{uuid}', { sysctl: form }, { uuid: id })
        : postJson('/core/tunables/add_item', { sysctl: form }),
    describe: (form) => form.tunable,
    onSaved: changed,
  })

  /** `name` is for the messages. */
  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('settings.hardware.tunables.errors.remove', { name }),
    done: (_, name) => msg('settings.hardware.tunables.notify.removed', { name }),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(
        await postJson('/core/tunables/del_item/{uuid}', {}, { uuid })
      )
      // Refused, and the answer gives no reason.
      if (result !== 'deleted') return []
      await changed()
    },
  })

  return { list, apply, editor, removal }
})
