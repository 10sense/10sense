<script setup lang="ts">
import { computed, onBeforeUnmount, useId, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import { mdiArrowRight, mdiGithub } from '@mdi/js'
import { settingsPaths } from '@/features/settings/paths'
import { MAX_TITLE } from '../../bugReport'
import { useAccess } from '../../composables/useAccess'
import { useBugReportStore } from '../../stores/bugReportStore'
import DisabledHint from '../DisabledHint.vue'
import DrawerFrame from '../DrawerFrame.vue'
import Notice from '../Notice.vue'
import TextAreaField from '../form/TextAreaField.vue'
import TextField from '../form/TextField.vue'

/**
 * A bug report, over whatever page the user is on: the shell mounts it while it is
 * open, not a route, so that the page under it stays as it is. It ends in a link to
 * GitHub's new issue, filled in. The drawer stays open then: the user closes it.
 */
const store = useBugReportStore()
const route = useRoute()
const { t } = useTranslation()
const id = useId()
const { opens } = useAccess()
/** OPNsense's own reports, for who can open that page. */
const hasCrashReports = computed(() => opens(settingsPaths.crashReports))

const titleTooLong = computed(() =>
  store.title.trim().length > MAX_TITLE
    ? t('app.bug_report.title_too_long', { max: MAX_TITLE })
    : undefined
)
const tooLong = computed(() =>
  store.fits || titleTooLong.value ? undefined : t('app.bug_report.too_long')
)
/** Why the report cannot go to GitHub yet. */
const blocked = computed(() => {
  if (!store.title.trim()) return t('app.bug_report.title_missing')
  if (titleTooLong.value) return titleTooLong.value
  if (!store.report.trim()) return t('app.bug_report.report_missing')
  return tooLong.value
})

// The browser's Back, or a sign-out: the page it was over is gone.
watch(() => route.path, store.close)
onBeforeUnmount(store.close)
</script>

<template>
  <DrawerFrame
    :title="$t('app.bug_report.title')"
    @close="store.close"
  >
    <Notice variant="warning">
      {{ $t('app.bug_report.recipient') }}
      <template v-if="hasCrashReports">{{ $t('app.bug_report.crash_reports.hint') }}</template>
      <template
        v-if="hasCrashReports"
        #actions
      >
        <!-- Closes by itself too: the user may be on that page already. -->
        <v-btn
          :to="settingsPaths.crashReports"
          :prepend-icon="mdiArrowRight"
          size="small"
          @click="store.close"
        >
          {{ $t('app.bug_report.crash_reports.link') }}
        </v-btn>
      </template>
    </Notice>
    <p class="mb-3">{{ $t('app.bug_report.intro') }}</p>
    <p class="mb-4">{{ $t('app.bug_report.thanks') }}</p>
    <TextField
      :id="`${id}-title`"
      v-model="store.title"
      :label="$t('app.bug_report.fields.title.label')"
      :error="titleTooLong"
      required
    />
    <TextAreaField
      :id="`${id}-report`"
      v-model="store.report"
      :label="$t('app.bug_report.fields.report.label')"
      :error="tooLong"
      :rows="12"
      :note-id="`${id}-public`"
      required
    />
    <p
      :id="`${id}-public`"
      class="text-body-small text-medium-emphasis"
    >
      {{ $t('app.bug_report.public') }}
    </p>
    <template #footer>
      <v-btn
        v-if="!store.isOnGitHub"
        color="secondary"
        variant="plain"
        @click="store.discard"
      >
        {{ $t('common.cancel') }}
      </v-btn>
      <DisabledHint :hint="blocked">
        <!-- A link, which no pop-up blocker stops; without the address of the firewall.
             The middle button opens it too, without a click. -->
        <v-btn
          color="primary"
          variant="flat"
          :prepend-icon="mdiGithub"
          :disabled="!!blocked"
          :href="blocked ? undefined : store.url"
          target="_blank"
          rel="noopener noreferrer"
          @click="store.markOpened"
          @mouseup.middle="store.markOpened"
        >
          {{ $t('app.bug_report.create') }}
        </v-btn>
      </DisabledHint>
    </template>
  </DrawerFrame>
</template>
