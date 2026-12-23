import { ref } from 'vue'
import { defineStore } from 'pinia'
import { isAxiosError } from 'axios'
import { SessionSchema } from '@shared/zod/tensense/session.dto'
import { getJson } from '@/lib/api'

export type SessionStatus = 'unknown' | 'signedIn' | 'signedOut'

/**
 * Plugin mode: the firewall's login session (os-10sense's `tensense/session`).
 * The API client takes the CSRF token from here, and the router guard the status.
 */
export const useSessionStore = defineStore('session', () => {
  const status = ref<SessionStatus>('unknown')
  const username = ref<string | null>(null)
  const csrf = ref<string | null>(null)
  /** While it is, the firewall refuses everything but its password page. */
  const passwordChangeRequired = ref(false)

  /** The request under way, one that waits through an outage and one that does not. */
  const pending = new Map<boolean, Promise<SessionStatus>>()

  function clear(next: SessionStatus) {
    status.value = next
    username.value = null
    csrf.value = null
    passwordChangeRequired.value = false
  }

  async function fetchSession(retry: boolean): Promise<SessionStatus> {
    try {
      const session = SessionSchema.parse(
        await getJson('/tensense/session/get', undefined, undefined, { retry })
      )
      status.value = 'signedIn'
      username.value = session.username
      csrf.value = session.csrf
      passwordChangeRequired.value = session.password_change_required === '1'
    } catch (error) {
      if (!isAxiosError(error) || error.response?.status !== 401) throw error
      clear('signedOut')
    }
    return status.value
  }

  /**
   * Asks the firewall again. Callers at the same time share one request. `wait`
   * waits through an outage (lib/apiRetry), for a request that does so itself;
   * the guard and the login page must hear that nothing answers.
   */
  function refresh({ wait = false } = {}): Promise<SessionStatus> {
    let request = pending.get(wait)
    if (!request) {
      request = fetchSession(wait).finally(() => pending.delete(wait))
      pending.set(wait, request)
    }
    return request
  }

  /** The status, asking the firewall only when it is not known yet. */
  async function ensure(options?: { wait?: boolean }): Promise<SessionStatus> {
    return status.value === 'unknown' ? refresh(options) : status.value
  }

  /** After a logout, or when the firewall shows the session is gone. */
  const signedOut = () => clear('signedOut')

  return { status, username, csrf, passwordChangeRequired, refresh, ensure, signedOut }
})
