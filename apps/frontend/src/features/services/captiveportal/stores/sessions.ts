import { computed } from 'vue'
import { defineStore } from 'pinia'
import { postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { DisconnectResultSchema, SessionSearchSchema } from '@shared/zod/services/captiveportal.dto'

export interface Session {
  /** Upstream's session id. */
  id: string
  zoneid: string
  /** Empty for a zone without authentication. */
  user: string
  /** How the client logged in, e.g. a server's name. */
  via: string
  ip: string
  /** Every address of the client, its first and those it roamed to. */
  ips: string[]
  mac: string
  /** Times in milliseconds. */
  since: number
  lastAccessed: number
  bytesIn: number
  bytesOut: number
}

/** The clients logged in to a zone (SessionController): live, so refreshed by hand. */
export const useCaptivePortalSessionsStore = defineStore('services/captive-portal/sessions', () => {
  const list = listSlice<Session>({
    loadFailed: msg('services.captive_portal.sessions.errors.load'),
    async fetch() {
      const { rows } = SessionSearchSchema.parse(await postSearch('/captiveportal/session/search'))
      return rows.map((row) => ({
        id: row.sessionId,
        zoneid: row.zoneid,
        user: row.userName ?? '',
        via: row.authenticated_via ?? '',
        ip: row.ipAddress ?? '',
        ips: row.ipAddresses,
        mac: row.macAddress ?? '',
        since: row.startTime * 1000,
        lastAccessed: row.last_accessed * 1000,
        bytesIn: row.bytes_in,
        bytesOut: row.bytes_out,
      }))
    },
  })

  /**
   * Logs a client off. Upstream answers with the session it removed, its
   * `terminateCause` the reason given; "UNKNOWN" when there was none.
   */
  const disconnect = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('services.captive_portal.sessions.errors.disconnect', { name }),
    done: (_, name) => msg('services.captive_portal.sessions.notify.disconnected', { name }),
    async run(sessionId) {
      const result = DisconnectResultSchema.parse(
        await postJson('/captiveportal/session/disconnect', { sessionId })
      )
      if (result.terminateCause !== 'Admin-Reset') return []
      await list.load()
    },
  })

  const isLoaded = computed(() => list.empty !== null)

  return { list, disconnect, isLoaded }
})
