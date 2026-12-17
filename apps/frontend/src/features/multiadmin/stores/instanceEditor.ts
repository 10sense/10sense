import { reactive, toRefs } from 'vue'
import { defineStore } from 'pinia'
import { msg, type Message } from '@shared/i18n/message'
import type { Credentials, ErrorCode } from '@shared/zod/multiadmin/instance.dto'
import { bus } from '@/lib/bus'
import { createInstance, testConnection, updateInstance } from '@/lib/multiadminApi'
import { apiError, codeMessage } from '@/lib/multiadminErrors'
import { useInstanceStore } from '@/store/instanceStore'
import { parseKeyFile } from '../keyFile'

/** `keep` (edit only) leaves the stored key as it is. */
export type KeyChoice = 'keep' | 'login' | 'key'

export interface InstanceForm {
  enabled: boolean
  name: string
  url: string
  choice: KeyChoice
  username: string
  password: string
  /** The pasted key file; see `parseKeyFile`. */
  keyFile: string
}

export interface InstanceDetail {
  /** null for a new instance. */
  id: string | null
  form: InstanceForm
}

const blank: InstanceForm = {
  enabled: true,
  name: '',
  url: '',
  choice: 'login',
  username: '',
  password: '',
  keyFile: '',
}

/** What the form says about the key; undefined means keep the stored one. */
function credentialsOf(form: InstanceForm): Credentials | undefined {
  if (form.choice === 'login') {
    return { kind: 'login', username: form.username, password: form.password }
  }
  if (form.choice === 'key') {
    return { kind: 'key', ...(parseKeyFile(form.keyFile) ?? { key: '', secret: '' }) }
  }
  return undefined
}

/** What a connection test covers; changing any of it calls for a new test. */
const connectionOf = (form: InstanceForm) => JSON.stringify([form.url.trim(), credentialsOf(form)])

/** Failures about the login or key, shown with those fields. */
const credentialCodes: ReadonlySet<ErrorCode> = new Set([
  'csrf_failed',
  'invalid_credentials',
  'key_denied',
  'key_issue_failed',
  'key_orphaned',
  'key_rejected',
  'login_rejected',
  'password_change_required',
])

/**
 * The instance drawer. Not an `editorSlice`: the backend answers with an error
 * status and a code, not with OPNsense's `result` and `validations`.
 */
export const useInstanceEditor = defineStore('instanceEditor', () => {
  /** Bumped when the drawer moves on, so older calls leave the state alone. */
  let latest = 0
  const state = reactive({
    detail: null as InstanceDetail | null,
    loading: false,
    loadError: null as Message[] | null,
    /** Why there is nothing to edit: the instance is gone. Not a failure. */
    unavailable: null as Message[] | null,
    /** Field name to error code. */
    validations: {} as Record<string, ErrorCode>,
    saving: false,
    saveError: null as Message[] | null,
    /** Like `saveError`, but about the login or key. */
    credentialsError: null as Message[] | null,
    testing: false,
    /** `connectionOf` the last form that passed the test. */
    tested: null as string | null,
    /** `connectionOf` the last form that failed it. */
    failed: null as string | null,
  })
  function reset() {
    state.testing = false
    state.tested = null
    state.failed = null
    state.detail = null
    state.loading = false
    state.loadError = null
    state.unavailable = null
    state.validations = {}
    state.saving = false
    state.saveError = null
    state.credentialsError = null
  }

  /** Forget the record, including any typed password or secret. */
  function close() {
    latest++
    reset()
  }

  async function open(id?: string): Promise<void> {
    const call = ++latest
    reset()
    if (!id) {
      state.detail = { id: null, form: { ...blank } }
      return
    }
    state.loading = true
    const instances = useInstanceStore()
    await instances.ensureLoaded()
    if (call !== latest) return
    state.loading = false
    const found = instances.list.rows.find((r) => r.id === id)
    if (!found) {
      // A list that did not load says so on the page behind.
      if (!instances.list.error) state.unavailable = [codeMessage('instance_not_found')]
      return
    }
    const { name, url, enabled } = found
    state.detail = { id, form: { ...blank, name, url, enabled, choice: 'keep' } }
  }

  /** Whether the form has something to connect with. */
  function hasCredentials(form: InstanceForm): boolean {
    if (form.choice === 'login') return !!form.username && !!form.password
    if (form.choice === 'key') return parseKeyFile(form.keyFile) !== null
    return !!state.detail?.id
  }

  const filled = (form: InstanceForm) => !!form.url.trim() && !!form.name.trim()

  const canTest = (form: InstanceForm) => filled(form) && hasCredentials(form)

  /** The test's verdict on what the form says now. */
  function testResult(form: InstanceForm): 'passed' | 'failed' | null {
    const connection = connectionOf(form)
    if (state.tested === connection) return 'passed'
    return state.failed === connection ? 'failed' : null
  }

  /**
   * A new connection (URL or key) has to pass the test before it is saved.
   * Other edits don't, so that an offline firewall can be renamed or disabled.
   */
  function canSave(form: InstanceForm): boolean {
    const saved = state.detail
    if (saved?.id && form.choice === 'keep' && form.url.trim() === saved.form.url) {
      return filled(form)
    }
    return canTest(form) && testResult(form) === 'passed'
  }

  function clearErrors() {
    state.validations = {}
    state.saveError = null
    state.credentialsError = null
  }

  async function test(form: InstanceForm): Promise<void> {
    const detail = state.detail
    if (!detail || state.testing || !canTest(form)) return
    const call = latest
    const connection = connectionOf(form)
    const credentials = credentialsOf(form)
    clearErrors()
    state.tested = null
    state.failed = null
    state.testing = true
    try {
      await testConnection({
        ...(detail.id ? { id: detail.id } : {}),
        url: form.url,
        ...(credentials ? { credentials } : {}),
      })
      if (call === latest) state.tested = connection
    } catch (error) {
      if (call === latest) {
        state.failed = connection
        fail(error, 'multiadmin.errors.test')
      }
    } finally {
      if (call === latest) state.testing = false
    }
  }

  /** Returns true when saved and the drawer is still on this record. */
  async function save(form: InstanceForm): Promise<boolean> {
    const detail = state.detail
    if (!detail || state.saving || !canSave(form)) return false
    const call = latest
    clearErrors()
    state.saving = true
    const { name, url, enabled } = form
    const credentials = credentialsOf(form)
    try {
      if (detail.id === null) {
        await createInstance({ name, url, enabled, credentials: credentials! })
      } else {
        await updateInstance(detail.id, {
          name,
          url,
          enabled,
          ...(credentials ? { credentials } : {}),
        })
      }
    } catch (error) {
      if (call === latest) {
        fail(error, 'multiadmin.errors.save')
        state.saving = false
      } else {
        // Nothing left to show it in, and it may say a key was left behind.
        bus.emit('notify', {
          severity: 'danger',
          message: [
            msg('multiadmin.notify.save_failed', { name: name.trim() }),
            reason(error, 'multiadmin.errors.save'),
          ],
        })
      }
      return false
    }
    const instances = useInstanceStore()
    await instances.list.load()
    // Not awaited: an offline firewall takes seconds to answer.
    void instances.refreshStatuses()
    bus.emit('notify', {
      severity: 'success',
      message: msg(detail.id === null ? 'multiadmin.notify.created' : 'multiadmin.notify.saved', {
        name: name.trim(),
      }),
    })
    if (call !== latest) return false
    state.saving = false
    return true
  }

  type Fallback = 'multiadmin.errors.test' | 'multiadmin.errors.save'

  /** Why a call failed, as one message. */
  function reason(error: unknown, fallback: Fallback): Message {
    const body = apiError(error)
    return body ? codeMessage(body.code, body.detail) : msg(fallback)
  }

  function fail(error: unknown, fallback: Fallback) {
    const body = apiError(error)
    // The backend's key and secret are one field here.
    const field = body?.field === 'key' || body?.field === 'secret' ? 'keyFile' : body?.field
    if (body && field) state.validations = { [field]: body.code }
    else if (body && credentialCodes.has(body.code)) {
      state.credentialsError = [reason(error, fallback)]
    } else state.saveError = [reason(error, fallback)]
  }

  return { ...toRefs(state), open, close, test, save, canTest, canSave, testResult }
})
