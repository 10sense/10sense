import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { isAxiosError } from 'axios'
import { SessionSchema } from '@shared/zod/tensense/session.dto'
import { urlMask } from '@/lib/acl'
import { getJson } from '@/lib/api'
import { failInOutage } from '@/lib/apiOutage'

export type SessionStatus = 'unknown' | 'signedIn' | 'signedOut'

/**
 * Plugin mode: the firewall's login session (os-10sense's `tensense/session`).
 * The API client takes the CSRF token from here, and the router guard the status.
 */
export const useSessionStore = defineStore('session', () => {
  const status = ref<SessionStatus>('unknown')
  const username = ref<string | null>(null)
  /** The firewall's configured hostname; null when it has not said. */
  const hostname = ref<string | null>(null)
  const csrf = ref<string | null>(null)
  /** While it is, the firewall refuses everything but its password page. */
  const passwordChangeRequired = ref(false)
  /** The URL patterns the user may use; null when the firewall has not said. */
  const access = ref<string[] | null>(null)
  const masks = computed(() => access.value?.map(urlMask))

  /**
   * Whether the user has the privilege for a URL of the firewall, e.g.
   * `/api/firewall/alias/search_item`. For what to show only: true when not known.
   */
  const can = (url: string) => masks.value?.some((mask) => mask.test(url)) ?? true

  /** The request under way. */
  let pending: Promise<SessionStatus> | null = null

  function clear(next: SessionStatus) {
    status.value = next
    username.value = null
    hostname.value = null
    csrf.value = null
    passwordChangeRequired.value = false
    access.value = null
  }

  async function fetchSession(): Promise<SessionStatus> {
    try {
      const session = SessionSchema.parse(await getJson('/tensense/session/get'))
      status.value = 'signedIn'
      username.value = session.username
      hostname.value = session.hostname ?? null
      csrf.value = session.csrf
      passwordChangeRequired.value = session.password_change_required === '1'
      access.value = session.access ?? null
    } catch (error) {
      if (!isAxiosError(error) || error.response?.status !== 401) throw error
      clear('signedOut')
    }
    return status.value
  }

  /**
   * Asks the firewall again. Callers at the same time share one request,
   * which waits through an outage as every read (lib/apiOutage). `wait` waits
   * with it, for a request that does so itself; the guard and the login page
   * must hear that nothing answers.
   */
  function refresh({ wait = false } = {}): Promise<SessionStatus> {
    pending ??= fetchSession().finally(() => (pending = null))
    return wait ? pending : failInOutage(pending)
  }

  /** The status, asking the firewall only when it is not known yet. */
  async function ensure(options?: { wait?: boolean }): Promise<SessionStatus> {
    return status.value === 'unknown' ? refresh(options) : status.value
  }

  /** After a logout, or when the firewall shows the session is gone. */
  const signedOut = () => clear('signedOut')

  return {
    status,
    username,
    hostname,
    csrf,
    passwordChangeRequired,
    can,
    refresh,
    ensure,
    signedOut,
  }
})
