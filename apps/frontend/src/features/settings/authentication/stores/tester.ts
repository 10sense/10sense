import { ref } from 'vue'
import { defineStore } from 'pinia'
import { msg } from '@shared/i18n/message'
import { fieldErrors } from '@shared/zod/common.dto'
import {
  AuthTesterResultSchema,
  AuthTesterServersSchema,
  type AuthTesterResult,
} from '@shared/zod/settings/authentication/servers.dto'
import { getJson, postJson } from '@/lib/api'
import { actionSlice, dataSlice } from '@/store/slices'

/**
 * The login test (the plugin's `auth_tester`: the legacy diag_authentication.php).
 * The password is only kept while it is typed and sent: it is dropped with the
 * answer, and never shown again.
 */
export const useAuthTesterStore = defineStore('settings/authentication/tester', () => {
  const servers = dataSlice<string[]>({
    loadFailed: msg('settings.authentication.tester.errors.load'),
    async fetch() {
      return AuthTesterServersSchema.parse(await getJson('/tensense/auth_tester/servers')).servers
    },
  })
  const server = ref('')
  const username = ref('')
  const password = ref('')
  const validations = ref<Record<string, string>>({})
  /** What the last test found, until the form is changed. */
  const result = ref<AuthTesterResult | null>(null)
  /** Whom the result is about: the username field may change after the test. */
  const testedAs = ref('')

  /** Loads the servers, and chooses the first when the chosen one is not among them. */
  async function load() {
    await servers.load()
    const { data } = servers
    if (data && !data.includes(server.value)) server.value = data[0] ?? ''
  }

  const test = actionSlice<[]>({
    failed: msg('settings.authentication.tester.errors.test'),
    async run() {
      validations.value = {}
      result.value = null
      const answer = AuthTesterResultSchema.parse(
        await postJson('/tensense/auth_tester/test', {
          tester: { server: server.value, username: username.value, password: password.value },
        })
      )
      if (answer.result !== 'ok') {
        validations.value = fieldErrors(answer, 'tester')
        return []
      }
      password.value = ''
      testedAs.value = username.value
      result.value = answer
    },
  })

  /** Forgets the last test and what was typed: the page starts afresh each time it opens. */
  function reset() {
    server.value = ''
    username.value = ''
    password.value = ''
    validations.value = {}
    result.value = null
    testedAs.value = ''
    test.clear()
  }

  return {
    servers,
    server,
    username,
    password,
    validations,
    result,
    testedAs,
    load,
    test,
    reset,
  }
})
