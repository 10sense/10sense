import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { getJson } from '@/lib/api'
import { failure, saysDenied } from '@/lib/apiErrors'
import { hostNames } from '@/lib/reverseLookup'
import { dataSlice } from '@/store/slices'
import { msg, type Message } from '@shared/i18n/message'
import { FirewallLogSchema, InterfaceNamesSchema } from '@shared/zod/firewall/log.dto'
import { toLiveEntry, type LiveEntry } from '../liveFilter'

/** How many entries the Live View may keep, newest first. */
export const historySizes = [1000, 5000, 10000] as const
export type HistorySize = (typeof historySizes)[number]

const readLog = async (query: Record<string, string>) =>
  FirewallLogSchema.parse(await getJson('/diagnostics/firewall/log', undefined, query))

/**
 * Upstream's Firewall › Log Files › Live View: the newest entries of the
 * filter log, then those that came since, asked for by the newest one's
 * digest, as upstream's page polls (`log?digest=`).
 */
export const useLiveLogStore = defineStore('firewall/log-files/live', () => {
  /** Newest first, at most `historySize`. Replaced, never changed in place. */
  const entries = shallowRef<readonly LiveEntry[]>([])
  /** Whether the entries were loaded once: until then there are none to show. */
  const loaded = ref(false)
  const loading = ref(false)
  const error = ref<Message[] | null>(null)
  /** The last read was refused, for a missing privilege. */
  const denied = computed(() => saysDenied(error.value))
  const historySize = ref<HistorySize>(1000)

  // A load replaces what a poll still running would add.
  let generation = 0
  let polling = false

  /** The newest entries, as many as the history holds. */
  async function load() {
    const call = ++generation
    loading.value = true
    try {
      const rows = await readLog({ limit: String(historySize.value) })
      if (call !== generation) return
      entries.value = rows.map(toLiveEntry)
      loaded.value = true
      error.value = null
    } catch (cause) {
      if (call === generation)
        error.value = failure(cause, msg('firewall.log_files.live.errors.load'))
    } finally {
      if (call === generation) loading.value = false
    }
  }

  /**
   * The entries since the newest, before it; one poll at a time, and none
   * while a load runs: it would add what the load brings again, or start
   * another load that drops the one running.
   */
  async function poll() {
    if (polling || loading.value) return
    const newest = entries.value[0]?.id
    if (!loaded.value || newest === undefined) return load()
    polling = true
    const call = generation
    try {
      const rows = await readLog({ digest: newest })
      if (call !== generation) return
      // The log is read back to the newest entry, which comes last; when it
      // is gone (the log turned over), all that came is new.
      const end = rows.findIndex((row) => row.__digest__ === newest)
      const fresh = (end === -1 ? rows : rows.slice(0, end)).map(toLiveEntry)
      if (fresh.length > 0) entries.value = [...fresh, ...entries.value].slice(0, historySize.value)
      error.value = null
    } catch (cause) {
      if (call === generation)
        error.value = failure(cause, msg('firewall.log_files.live.errors.load'))
    } finally {
      polling = false
    }
  }

  /** Keeps as many entries as `size`, read anew. */
  function setHistorySize(size: HistorySize) {
    historySize.value = size
    return load()
  }

  /** Interface descriptions by device (vtnet0 → WAN), as the entries name the device. */
  const interfaces = dataSlice<Record<string, string>>({
    loadFailed: msg('firewall.log_files.live.errors.interfaces'),
    async fetch() {
      return InterfaceNamesSchema.parse(await getJson('/diagnostics/interface/get_interface_names'))
    },
  })

  /** Host names of the addresses, when asked for: upstream's "Lookup hostnames". */
  const hosts = hostNames()

  return {
    entries,
    loaded,
    loading,
    error,
    denied,
    historySize,
    load,
    poll,
    setHistorySize,
    interfaces,
    hosts,
  }
})
