import { computed } from 'vue'
import { defineStore } from 'pinia'
import { msg } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'
import { SystemStatusSchema, type StatusLevel } from '@shared/zod/core/system-status.dto'
import { getJson, postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { useSessionStore } from '@/store/sessionStore'
import { actionSlice, dataSlice } from '@/store/slices'
import { upstreamPagePath } from '../systemStatusPaths'

export interface StatusMessage {
  /** The subsystem, e.g. `crashreporter`. */
  id: string
  /** Texts as the firewall wrote them. */
  title: string
  message: string
  level: StatusLevel
  location: string | null
  /** In milliseconds. */
  time: number | null
  isBanner: boolean
  canDismiss: boolean
}

/** The firewall's system status messages (OPNsense\Core\Api\SystemController). */
export const useSystemStatusStore = defineStore('systemStatus', () => {
  const session = useSessionStore()
  /** Whether the user may read them: a privilege of its own. */
  const permitted = computed(() => session.can('/api/core/system/status'))

  /** The page the last load was for. */
  let page = '/'

  const status = dataSlice({
    loadFailed: msg('app.system_status.load_failed'),
    async fetch() {
      const { metadata, subsystems } = SystemStatusSchema.parse(
        await getJson('/core/system/status', undefined, { path: upstreamPagePath(page) })
      )
      // In the firewall's order: worst first.
      const messages: StatusMessage[] = Object.entries(subsystems ?? {}).map(([id, s]) => ({
        id,
        title: s.title,
        message: s.message,
        level: s.status,
        location: s.location ?? null,
        time: s.timestamp ? s.timestamp * 1000 : null,
        isBanner: s.isBanner,
        // Upstream bug: it offers to dismiss a message without a location too,
        // which dismissStatusAction then refuses.
        canDismiss: !s.persistent && !!s.location,
      }))
      return { level: metadata.system.status, system: metadata.system, messages }
    },
  })

  const all = computed(() => status.data?.messages ?? [])
  const messages = computed(() => all.value.filter((m) => !m.isBanner))
  /** As upstream, only the first banner is shown. */
  const banner = computed(() => all.value.find((m) => m.isBanner) ?? null)

  /**
   * Loads the messages for the page at `path`, or again for the last one; nothing
   * for a user who may not read them.
   */
  async function load(path = page) {
    page = path
    if (permitted.value) await status.load()
  }

  const dismissal = actionSlice({
    failed: msg('app.system_status.dismiss_failed'),
    key: (id: string) => id,
    async run(id: string) {
      const result = StatusResultSchema.parse(
        await postJson('/core/system/dismiss_status', { subject: id })
      )
      if (result.status !== 'ok') return []
      await load()
    },
  })

  bus.on('system:changed', () => void load())

  return { permitted, status, messages, banner, load, dismissal }
})
