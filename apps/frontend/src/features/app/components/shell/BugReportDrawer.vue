<script setup lang="ts">
import { computed, onBeforeUnmount, useId, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import { mdiGithub } from '@mdi/js'
import { useBugReportStore } from '../../stores/bugReportStore'
import DisabledHint from '../DisabledHint.vue'
import DrawerFrame from '../DrawerFrame.vue'
import TextAreaField from '../form/TextAreaField.vue'
import TextField from '../form/TextField.vue'

/**
 * A bug report, over whatever page the user is on: the shell mounts it while it is
 * open, not a route, so that the page under it stays as it is. It ends in a link to
 * GitHub's form, filled in. The drawer stays open then: the user closes it.
 */
const store = useBugReportStore()
const route = useRoute()
const { t } = useTranslation()
const id = useId()

const tooLong = computed(() => (store.fits ? undefined : t('app.bug_report.too_long')))
/** Why the report cannot go to GitHub yet. */
const blocked = computed(() => {
  if (!store.title.trim()) return t('app.bug_report.title_missing')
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
    <p class="mb-3">{{ $t('app.bug_report.intro') }}</p>
    <p class="mb-4">{{ $t('app.bug_report.thanks') }}</p>
    <TextField
      :id="`${id}-title`"
      v-model="store.title"
      :label="$t('app.bug_report.fields.title.label')"
      required
    />
    <TextAreaField
      :id="`${id}-report`"
      v-model="store.report"
      :label="$t('app.bug_report.fields.report.label')"
      :error="tooLong"
      :rows="18"
      required
    />
    <p class="text-body-small text-medium-emphasis">{{ $t('app.bug_report.public') }}</p>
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
        <!-- A link, which no pop-up blocker stops; without the address of the firewall. -->
        <v-btn
          color="primary"
          variant="flat"
          :prepend-icon="mdiGithub"
          :disabled="!!blocked"
          :href="blocked ? undefined : store.url"
          target="_blank"
          rel="noopener noreferrer"
          @click="store.markOpened"
        >
          {{ $t('app.bug_report.create') }}
        </v-btn>
      </DisabledHint>
    </template>
  </DrawerFrame>
</template>
