import { computed, onScopeDispose, reactive, watch, type MaybeRefOrGetter, toValue } from 'vue'
import { failure } from '@/lib/apiErrors'
import { msg, type Message } from '@shared/i18n/message'
import { useBackupHistoryStore } from '../../stores/backup/history'

/**
 * The changes from one backup to another, for as long as the drawer shows them.
 * They are not kept in a store: a diff of configurations can hold secrets.
 *
 * Only the newest request writes: switching quickly never shows an older answer,
 * and the old one is dropped at once, so it is never shown under the new choice.
 */
export function useBackupDiff(
  newer: MaybeRefOrGetter<string>,
  older: MaybeRefOrGetter<string | undefined>
) {
  const store = useBackupHistoryStore()
  const state = reactive({
    loading: false,
    lines: null as string[] | null,
    error: null as Message[] | null,
  })

  let latest = 0
  async function load() {
    const call = ++latest
    const [from, to] = [toValue(newer), toValue(older)]
    state.lines = null
    state.error = null
    state.loading = to !== undefined
    if (to === undefined) return
    try {
      const lines = await store.diff(from, to)
      if (call === latest) state.lines = lines
    } catch (error) {
      if (call === latest) state.error = failure(error, msg('settings.backup.history.errors.diff'))
    } finally {
      if (call === latest) state.loading = false
    }
  }

  watch([() => toValue(newer), () => toValue(older)], load, { immediate: true })
  onScopeDispose(() => latest++)

  return {
    state,
    retry: load,
    /** The lines as one text; '' when there are none. */
    text: computed(() => state.lines?.join('\n') ?? ''),
  }
}
