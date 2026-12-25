import { computed, onMounted, type ComputedRef } from 'vue'
import type { Option } from '@shared/zod/common.dto'
import type { ModelValues } from '@/lib/model/wire'

/** What of a Kea settings store this needs: its form, to load and read. */
interface KeaSettings {
  form: {
    saved: ModelValues | null | undefined
    loading: boolean
    load(): Promise<unknown>
  }
}

/**
 * The options of a subnet's interface field: `all` narrowed to the interfaces
 * Kea listens on (its settings' Interfaces), plus "None" and `current`, the
 * subnet's own as saved. Upstream offers every interface, though a subnet on
 * one Kea does not listen on is never served. With no interface chosen in the
 * settings yet, all are offered.
 */
export function useListeningInterfaceOptions(
  settings: KeaSettings,
  all: () => Option[],
  current: () => unknown
): ComputedRef<Option[]> {
  loadOnMount(settings)
  return computed(() => listeningOf(settings, all(), current()))
}

function loadOnMount(settings: KeaSettings) {
  onMounted(() => {
    if (!settings.form.saved && !settings.form.loading) void settings.form.load()
  })
}

function listeningOf(settings: KeaSettings, all: Option[], current: unknown): Option[] {
  const chosen = settings.form.saved?.['general.interfaces']
  const listening = Array.isArray(chosen) ? chosen : []
  if (listening.length === 0) return all
  return all.filter(({ value }) => value === '' || value === current || listening.includes(value))
}
