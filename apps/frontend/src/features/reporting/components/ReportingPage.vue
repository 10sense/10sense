<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useTranslation } from 'i18next-vue'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import PanelTabs from '@/features/app/components/panel/PanelTabs.vue'
import PageActions from '@/features/settings/components/common/PageActions.vue'
import { keepFocus } from '@/features/settings/components/common/keepFocus'
import { useMessage } from '@/lib/useMessage'
import type { Message } from '@shared/i18n/message'
import { reportingPages, type ReportingPageId } from '../pages'

/** The frame of every tab: the page's title and tabs, its actions, and why it could not load. */
const props = defineProps<{
  page: ReportingPageId
  error?: Message[] | null
  /** Loads again what failed. */
  retry?: () => Promise<unknown>
}>()
defineSlots<{
  default(): unknown
  /** Buttons, next to the tabs. */
  actions?(): unknown
}>()

const { t } = useTranslation()
const { render } = useMessage()

const tabs = computed(() =>
  reportingPages[props.page].tabs.map(({ labelKey, to }) => ({ label: t(labelKey), to }))
)
const heading = useTemplateRef<HTMLElement>('heading')
function onRetry() {
  // The Retry button goes with the error.
  void keepFocus(
    async () => void (await props.retry?.()),
    () => heading.value
  )
}
</script>

<template>
  <div>
    <h1
      ref="heading"
      class="h5 mb-3"
      tabindex="-1"
    >
      {{ $t(reportingPages[page].titleKey) }}
    </h1>
    <div class="d-flex flex-wrap align-items-start column-gap-3">
      <PanelTabs
        :label="$t(reportingPages[page].viewsKey)"
        :tabs="tabs"
      />
      <PageActions v-if="$slots.actions">
        <slot name="actions" />
      </PageActions>
    </div>
    <div role="alert">
      <LoadErrorAlert
        v-if="error"
        :message="render(error)"
        @retry="onRetry"
      />
    </div>
    <slot />
  </div>
</template>
