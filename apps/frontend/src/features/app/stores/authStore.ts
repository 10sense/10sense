import { defineStore } from 'pinia'
import { ref } from 'vue'
import { msg } from '@shared/i18n/message'
import { bus } from '@/lib/bus'
import { endSession, openLogin, submitLogin, type LoginPage } from '@/lib/opnsenseSession'
import { reloadTo } from '@/lib/reload'
import { useLocalStore } from '@/store/localStore'
import { useSessionStore } from '@/store/sessionStore'

export type AuthError = 'invalidCredentials' | 'csrf' | 'rejected' | 'unavailable' | 'expired'

/**
 * Logging in and out. Who is signed in is the session store's to say. The
 * session guard (features/login/guard.ts) leads on after a login. A logout, like a
 * lost session, ends in a new page, so nothing the user read stays in this one.
 */
export const useAuthStore = defineStore('auth', () => {
  const localStore = useLocalStore()
  const session = useSessionStore()

  const busy = ref(false)
  /** The next page is on its way: this one takes no more input. */
  const leaving = ref(false)
  const error = ref<AuthError | null>(null)
  /** The firewall's own wording, for the 'rejected' error. */
  const errorDetail = ref('')

  function leave() {
    leaving.value = true
    bus.emit('session:started')
  }

  /** A page that does not lead on from the login form. */
  function refused(page: Exclude<LoginPage, { kind: 'passed' }>) {
    errorDetail.value = page.kind === 'rejected' ? page.detail : ''
    // The form coming back is how the firewall says no.
    const errors = {
      form: 'invalidCredentials',
      rejected: 'rejected',
      csrfFailed: 'csrf',
      unavailable: 'unavailable',
    } as const
    error.value = errors[page.kind]
  }

  async function run(action: () => Promise<unknown>) {
    if (busy.value || leaving.value) return
    busy.value = true
    error.value = null
    try {
      await action()
    } catch (cause) {
      console.error('Authentication request failed', cause)
      error.value = 'unavailable'
    } finally {
      busy.value = false
    }
  }

  /** The page a login led on to is there. No new document: take input again (logout). */
  function arrived() {
    leaving.value = false
  }

  /** The session ran out while the login page was asking for a new password. */
  function expired() {
    error.value = 'expired'
  }

  /** After the firewall did not answer: a session found now leads on. */
  const check = () =>
    run(async () => {
      if ((await session.refresh()) === 'signedIn' && !session.passwordChangeRequired) {
        leave()
      }
    })

  const login = (username: string, password: string, remember: boolean) =>
    run(async () => {
      // A fresh token each time: the one from page load may have expired.
      let page = await openLogin()
      // Without a form there is already a session, from another tab.
      const submit = page.kind === 'form'
      if (page.kind === 'form') page = await submitLogin(page.csrf, username, password)
      if (page.kind !== 'passed') return refused(page)

      if ((await session.refresh()) !== 'signedIn') {
        error.value = 'unavailable'
        return
      }
      if (submit) localStore.username = remember ? username : ''
      // A required password change keeps the user on the login page, which asks for it.
      if (!session.passwordChangeRequired) leave()
    })

  /** `stay` on the login page, where no user data was read: it asks for a login again. */
  const logout = ({ stay = false } = {}) =>
    run(async () => {
      try {
        await endSession()
      } catch (cause) {
        console.error('Logout failed', cause)
        bus.emit('notify', { severity: 'danger', message: msg('login.errors.logout') })
        return
      }
      if (stay) return session.signedOut()
      leaving.value = true
      reloadTo('/login')
    })

  return { busy, leaving, error, errorDetail, check, arrived, expired, login, logout }
})
