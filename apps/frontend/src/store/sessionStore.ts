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

  let pending: Promise<SessionStatus> | null = null

  function clear(next: SessionStatus) {
    status.value = next
    username.value = null
    csrf.value = null
    passwordChangeRequired.value = false
  }

  async function fetchSession(): Promise<SessionStatus> {
    try {
      const session = SessionSchema.parse(await getJson('/tensense/session/get'))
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

  /** Asks the firewall again. Callers at the same time share one request. */
  function refresh(): Promise<SessionStatus> {
    pending ??= fetchSession().finally(() => {
      pending = null
    })
    return pending
  }

  /** The status, asking the firewall only when it is not known yet. */
  async function ensure(): Promise<SessionStatus> {
    return status.value === 'unknown' ? refresh() : status.value
  }

  /** After a login: the next `ensure()` asks the firewall. */
  const forget = () => clear('unknown')
  /** After a logout, or when the firewall shows the session is gone. */
  const signedOut = () => clear('signedOut')

  return { status, username, csrf, passwordChangeRequired, refresh, ensure, forget, signedOut }
})
