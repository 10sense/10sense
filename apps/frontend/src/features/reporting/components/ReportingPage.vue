<script setup lang="ts">
import { computed, inject, useTemplateRef } from 'vue'
import { useTranslation } from 'i18next-vue'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import PanelTabs from '@/features/app/components/panel/PanelTabs.vue'
import { keepFocus } from '@/features/app/composables/keepFocus'
import { pageFrameKey } from '@/features/app/composables/pageFrame'
import { useMessage } from '@/lib/useMessage'
import type { Message } from '@shared/i18n/message'
import { reportingPages, type ReportingPageId } from '../pages'

/**
 * The frame of every tab: the page's title and tabs, and why it could not
 * load. Under a `PageFrame` (the page's parent route), only why it could not
 * load: the title and tabs are the frame's, the buttons a view of the route
 * (`withActions`).
 */
const props = defineProps<{
  page: ReportingPageId
  error?: Message[] | null
  /** Loads again what failed. */
  retry?: () => Promise<unknown>
}>()
defineSlots<{
  default(): unknown
}>()

const { t } = useTranslation()
const { render } = useMessage()

const tabs = computed(() =>
  reportingPages[props.page].tabs.map(({ labelKey, to }) => ({ label: t(labelKey), to }))
)
/** The page's frame, when it is the parent route: it has the title and tabs. */
const frame = inject(pageFrameKey, null)
const heading = useTemplateRef<HTMLElement>('heading')
function onRetry() {
  // The Retry button goes with the error.
  void keepFocus(
    async () => void (await props.retry?.()),
    () => frame?.heading() ?? heading.value
  )
}
</script>

<template>
  <div>
    <template v-if="!frame">
      <h1
        ref="heading"
        class="text-title-large mb-3"
        tabindex="-1"
      >
        {{ $t(reportingPages[page].titleKey) }}
      </h1>
      <div class="d-flex flex-wrap align-start gc-3">
        <PanelTabs
          :label="$t(reportingPages[page].viewsKey)"
          :tabs="tabs"
        />
      </div>
    </template>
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
