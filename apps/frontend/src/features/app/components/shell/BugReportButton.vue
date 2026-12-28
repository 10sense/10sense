<script setup lang="ts">
import { mergeProps } from 'vue'
import { useRoute } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import { mdiBugOutline } from '@mdi/js'
import { multiMode, pluginMode } from '@/lib/mode'
import { appVersion } from '@/lib/version'
import { reportText, type BugContext } from '../../bugReport'
import { useBugReportStore } from '../../stores/bugReportStore'
import { useShellStore } from '../../stores/shellStore'
import { useUpdateAvailabilityStore } from '../../stores/updateAvailabilityStore'

/** Opens the bug report (`BugReportDrawer`), which starts with where the user is now. */
const route = useRoute()
const { t, i18next } = useTranslation()
const shell = useShellStore()
const bugReport = useBugReportStore()
// Multi-admin polls no firmware status (AppShellLayout).
const updates = multiMode ? null : useUpdateAvailabilityStore()

const context = (): BugContext => ({
  app: appVersion,
  opnsense: updates?.installed ?? '',
  page: route.matched.at(-1)?.path ?? '',
  build: multiMode ? 'multi' : pluginMode ? 'plugin' : 'single',
  browser: navigator.userAgent,
  window: `${window.innerWidth} × ${window.innerHeight}`,
  theme: shell.dark ? 'dark' : 'light',
  language: i18next.language,
})
</script>

<template>
  <v-tooltip
    :text="$t('app.bug_report.title')"
    location="bottom"
  >
    <template #activator="{ props: tooltip }">
      <v-btn
        v-bind="mergeProps(tooltip, { 'aria-haspopup': 'dialog' })"
        variant="text"
        size="small"
        :icon="mdiBugOutline"
        :aria-label="$t('app.bug_report.title')"
        @click="bugReport.open(() => reportText(context(), t))"
      />
    </template>
  </v-tooltip>
</template>
