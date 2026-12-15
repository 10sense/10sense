<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'
import { BButton, BCard, BSpinner } from 'bootstrap-vue-next'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import OutputBlock from '../../components/common/OutputBlock.vue'
import StaticAction from '../../components/common/StaticAction.vue'
import { keepFocus } from '@/features/app/composables/keepFocus'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { useCrashReportStore } from '../../stores/crash-reports/report'

// Crash reports, laid out as the legacy crash_reporter.php. The core API lacks it: the os-10sense
// plugin serves it, and without the plugin the page is static.
//
// Unlike upstream, "Report an issue" does not claim that an issue was detected.

const store = useCrashReportStore()
onMounted(() => void store.load())

const report = computed(() => store.report)
const detected = computed(() => report.value?.detected === '1')
const canSubmit = computed(() => report.value?.can_submit === '1')
const showReport = computed(() => detected.value || store.composing)
const busy = computed(() => store.submit.busy || store.dismiss.busy)

const message = computed(() => {
  if (showReport.value) {
    if (!canSubmit.value) return 'settings.crash_reports.messages.development'
    return detected.value ? 'settings.crash_reports.messages.detected' : null
  }
  if (store.outcome === 'submitted') return 'settings.crash_reports.messages.submitted'
  if (store.outcome === 'dismissed' && canSubmit.value) {
    return 'settings.crash_reports.messages.dismissed'
  }
  return 'settings.crash_reports.messages.none'
})

const content = useTemplateRef<HTMLElement>('content')
/** The pressed button goes with the report, or is disabled while it works. */
function run(action: () => Promise<unknown>) {
  void keepFocus(action, () => content.value)
}
function compose() {
  run(async () => (store.composing = true))
}
</script>

<template>
  <SettingsPage
    v-if="store.missing"
    page="crash-reports"
    no-api
  >
    <SettingsCard :title="$t('settings.crash_reports.sections.crash_reporter')">
      <template #actions>
        <StaticAction>{{ $t('settings.crash_reports.report_issue') }}</StaticAction>
      </template>
    </SettingsCard>
  </SettingsPage>
  <SettingsPage
    v-else
    page="crash-reports"
    :list="{ error: store.loadError, load: store.load }"
  >
    <ActionError :action="store.submit" />
    <ActionError :action="store.dismiss" />
    <div
      v-if="!report && store.loading"
      role="status"
    >
      <BSpinner aria-hidden="true" />
      <span class="visually-hidden">{{ $t('common.loading') }}</span>
    </div>
    <BCard v-if="report">
      <div
        ref="content"
        tabindex="-1"
      >
        <p
          class="fw-semibold"
          role="status"
        >
          {{ message ? $t(message) : '' }}
        </p>
        <BButton
          v-if="!showReport"
          variant="primary"
          @click="compose"
        >
          {{ $t('settings.crash_reports.report_issue') }}
        </BButton>

        <template v-if="showReport">
          <template v-if="canSubmit">
            <h3>{{ $t('settings.crash_reports.question') }}</h3>
            <hr />
            <p>{{ $t('settings.crash_reports.contact') }}</p>
            <TextField
              id="crash-email"
              v-model="store.email"
              autocomplete="email"
              :label="$t('settings.crash_reports.fields.email.label')"
              :placeholder="$t('settings.crash_reports.fields.email.placeholder')"
              :error="store.validations.email"
            />
            <TextAreaField
              id="crash-description"
              v-model="store.description"
              :rows="5"
              :label="$t('settings.crash_reports.fields.description.label')"
              :placeholder="$t('settings.crash_reports.fields.description.placeholder')"
              :error="store.validations.description"
            />
          </template>
          <div class="d-flex flex-wrap gap-2 mb-3">
            <BButton
              v-if="canSubmit"
              variant="primary"
              :loading="store.submit.busy"
              :loading-text="$t('common.loading')"
              :disabled="busy"
              @click="run(() => store.submit.run())"
            >
              {{ $t('settings.crash_reports.actions.submit') }}
            </BButton>
            <BButton
              variant="outline-secondary"
              :disabled="busy"
              @click="run(() => store.dismiss.run())"
            >
              {{ $t('settings.crash_reports.actions.dismiss') }}
            </BButton>
          </div>
          <template v-if="canSubmit">
            <hr />
            <p>{{ $t('settings.crash_reports.review') }}</p>
          </template>
          <section
            v-for="section in report.report"
            :key="section.title"
          >
            <h2 class="fs-6">{{ section.title }}</h2>
            <OutputBlock
              wrap
              :label="section.title"
              :text="section.content"
            />
          </section>
        </template>
      </div>
    </BCard>
  </SettingsPage>
</template>
