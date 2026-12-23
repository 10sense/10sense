import { ref } from 'vue'
import { defineStore } from 'pinia'
import { isAxiosError } from 'axios'
import { msg, text } from '@shared/i18n/message'
import { fieldErrors } from '@shared/zod/common.dto'
import { PasswordResultSchema, type PasswordChange } from '@shared/zod/tensense/account.dto'
import { postJson } from '@/lib/api'
import { failure } from '@/lib/apiErrors'
import { actionSlice } from '@/store/slices'

/** The signed-in user's own password, through the os-10sense plugin. */
export const usePasswordStore = defineStore('login/password', () => {
  /** The firewall's answer, by field. */
  const validations = ref<Record<string, string>>({})

  const save = actionSlice<[PasswordChange]>({
    failed: msg('login.password.errors.save'),
    done: msg('login.password.saved'),
    // The session ran out: by now the login page is there, so the toast says why.
    failure: (error, what) =>
      isAxiosError(error) && error.response?.status === 401
        ? [msg('login.errors.expired')]
        : failure(error, what),
    async run(account) {
      validations.value = {}
      const result = PasswordResultSchema.parse(
        await postJson('/tensense/account/password', { account })
      )
      if (result.result === 'saved') return
      validations.value = fieldErrors(result, 'account')
      return result.message ? [text(result.message)] : []
    },
  })

  /** The firewall's answer was about the value before this edit. */
  function edited(field: keyof PasswordChange) {
    delete validations.value[field]
    save.clear()
  }

  function reset() {
    validations.value = {}
    save.clear()
  }

  return { validations, save, edited, reset }
})
