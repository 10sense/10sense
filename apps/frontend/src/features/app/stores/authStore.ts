import { defineStore } from 'pinia'
import { ref } from 'vue'
import { endSession, fetchSession, submitLogin, type SessionPage } from '@/lib/opnsenseSession'
import { useLocalStore } from '@/store/localStore'
import { useSessionStore } from '@/store/sessionStore'

export type AuthStatus = 'checking' | 'signedOut' | 'signedIn'
export type AuthError = 'invalidCredentials' | 'csrf' | 'rejected' | 'unavailable'

export const useAuthStore = defineStore('auth', () => {
  const localStore = useLocalStore()
  const session = useSessionStore()

  const status = ref<AuthStatus>('checking')
  const busy = ref(false)
  const error = ref<AuthError | null>(null)
  /** The firewall's own wording, for the 'rejected' error. */
  const errorDetail = ref('')
  /** Known only after logging in here; the firewall does not report it. */
  const username = ref<string | null>(null)
  const passwordChangeRequired = ref(false)

  function apply(page: SessionPage) {
    // The API's view of the session (plugin mode) is read again on the next page.
    if (page.kind === 'signedIn') session.forget()
    if (page.kind === 'signedOut') session.signedOut()
    status.value = page.kind === 'signedIn' ? 'signedIn' : 'signedOut'
    passwordChangeRequired.value = page.kind === 'signedIn' && page.passwordChangeRequired
    errorDetail.value = page.kind === 'rejected' ? page.detail : ''
    if (page.kind === 'rejected') error.value = 'rejected'
    if (page.kind === 'csrfFailed') error.value = 'csrf'
    if (page.kind === 'unavailable') error.value = 'unavailable'
  }

  async function run(action: () => Promise<void>) {
    if (busy.value) return
    busy.value = true
    error.value = null
    try {
      await action()
    } catch (cause) {
      console.error('Authentication request failed', cause)
      status.value = 'signedOut'
      error.value = 'unavailable'
    } finally {
      busy.value = false
    }
  }

  const check = () => run(async () => apply(await fetchSession()))

  const login = (name: string, password: string, remember: boolean) =>
    run(async () => {
      // A fresh token each time: the one from page load may have expired.
      const before = await fetchSession()
      if (before.kind !== 'signedOut') {
        username.value = null
        apply(before)
        return
      }
      const after = await submitLogin(before.csrf, name, password)
      apply(after)
      // The form coming back is how the firewall says no.
      if (after.kind === 'signedOut') error.value = 'invalidCredentials'
      if (after.kind === 'signedIn') {
        username.value = name
        localStore.username = remember ? name : ''
      }
    })

  const logout = () =>
    run(async () => {
      await endSession()
      username.value = null
      apply(await fetchSession())
    })

  return {
    status,
    busy,
    error,
    errorDetail,
    username,
    passwordChangeRequired,
    check,
    login,
    logout,
  }
})
