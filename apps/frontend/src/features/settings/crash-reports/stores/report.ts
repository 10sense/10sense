import { ref } from 'vue'
import { defineStore } from 'pinia'
import { msg, text } from '@shared/i18n/message'
import { fieldErrors } from '@shared/zod/common.dto'
import {
  CrashReportSchema,
  CrashSubmitResultSchema,
  type CrashReport,
} from '@shared/zod/settings/crash-reports/report.dto'
import { getJson, postJson } from '@/lib/api'
import { actionSlice, dataSlice } from '@/store/slices'

/** The firewall uploads the report before it answers. */
const SUBMIT_TIMEOUT = 90_000

/** The crash reporter (legacy crash_reporter.php), through the os-10sense plugin. */
export const useCrashReportStore = defineStore('settings/crash-reports', () => {
  const report = dataSlice<CrashReport>({
    loadFailed: msg('settings.crash_reports.errors.load'),
    async fetch() {
      return CrashReportSchema.parse(await getJson('/tensense/crash_reporter/get'))
    },
  })
  /** The user asked to report an issue, whether or not one was detected. */
  const composing = ref(false)
  /** What the user did last, which the page then says. */
  const outcome = ref<'submitted' | 'dismissed' | null>(null)
  const email = ref('')
  const description = ref('')
  const validations = ref<Record<string, string>>({})

  /** Loads the report, whose address fills an empty email field. */
  async function loadReport() {
    await report.load()
    // After a failure the data is the last report's, whose address the user may have removed.
    if (report.data && !report.error) email.value ||= report.data.email
  }

  async function load() {
    composing.value = false
    outcome.value = null
    validations.value = {}
    await loadReport()
  }

  /** The report is gone from the firewall: shows that, and what was done with it. */
  async function close(done: 'submitted' | 'dismissed') {
    composing.value = false
    description.value = ''
    outcome.value = done
    await loadReport()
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
