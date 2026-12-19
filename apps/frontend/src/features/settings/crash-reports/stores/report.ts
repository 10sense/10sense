import { ref } from 'vue'
import { defineStore } from 'pinia'
import { isAxiosError } from 'axios'
import { msg, text, type Message } from '@shared/i18n/message'
import { fieldErrors } from '@shared/zod/common.dto'
import {
  CrashReportSchema,
  CrashSubmitResultSchema,
  type CrashReport,
} from '@shared/zod/settings/crash-reports/report.dto'
import { getJson, postJson } from '@/lib/api'
import { failure } from '@/lib/apiErrors'
import { actionSlice } from '@/store/slices'

/** The firewall uploads the report before it answers. */
const SUBMIT_TIMEOUT = 90_000

/** The crash reporter (legacy crash_reporter.php), through the os-10sense plugin. */
export const useCrashReportStore = defineStore('settings/crash-reports', () => {
  const report = ref<CrashReport | null>(null)
  const loading = ref(false)
  const loadError = ref<Message[] | null>(null)
  /** The firewall does not have the os-10sense plugin. */
  const missing = ref(false)
  /** The user asked to report an issue, whether or not one was detected. */
  const composing = ref(false)
  /** What the user did last, which the page then says. */
  const outcome = ref<'submitted' | 'dismissed' | null>(null)
  const email = ref('')
  const description = ref('')
  const validations = ref<Record<string, string>>({})

  async function fetchReport() {
    loading.value = true
    loadError.value = null
    try {
      report.value = CrashReportSchema.parse(await getJson('/tensense/crash_reporter/get'))
      missing.value = false
      email.value ||= report.value.email
    } catch (error) {
      missing.value = isAxiosError(error) && error.response?.status === 404
      loadError.value = failure(error, msg('settings.crash_reports.errors.load'))
    } finally {
      loading.value = false
    }
  }

  async function load() {
    composing.value = false
    outcome.value = null
    validations.value = {}
    await fetchReport()
  }

  /** The report is gone from the firewall: shows that, and what was done with it. */
  async function close(done: 'submitted' | 'dismissed') {
    composing.value = false
    description.value = ''
    outcome.value = done
    await fetchReport()
  }

  const submit = actionSlice<[]>({
    failed: msg('settings.crash_reports.errors.submit'),
    async run() {
      validations.value = {}
      const result = CrashSubmitResultSchema.parse(
        await postJson(
          '/tensense/crash_reporter/submit',
          { crash_report: { email: email.value, description: description.value } },
          undefined,
          { timeout: SUBMIT_TIMEOUT }
        )
      )
      if (result.result !== 'saved') {
        validations.value = fieldErrors(result, 'crash_report')
        return result.message ? [text(result.message)] : []
      }
      await close('submitted')
    },
  })

  const dismiss = actionSlice<[]>({
    failed: msg('settings.crash_reports.errors.dismiss'),
    async run() {
      const result = CrashSubmitResultSchema.parse(
        await postJson('/tensense/crash_reporter/dismiss')
      )
      if (result.result !== 'saved') return []
      validations.value = {}
      await close('dismissed')
    },
  })

  return {
    report,
    loading,
    loadError,
    missing,
    composing,
    outcome,
    email,
    description,
    validations,
    load,
    submit,
    dismiss,
  }
})
