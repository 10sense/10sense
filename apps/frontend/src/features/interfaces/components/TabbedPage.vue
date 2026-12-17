<script setup lang="ts">
import { computed, inject, useTemplateRef } from 'vue'
import { useTranslation } from 'i18next-vue'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import PanelTabs from '@/features/app/components/panel/PanelTabs.vue'
import ServiceControls from '@/features/app/components/ServiceControls.vue'
import PendingChangesButton from '@/features/app/components/PendingChangesButton.vue'
import { keepFocus } from '@/features/app/composables/keepFocus'
import { pageFrameKey } from '@/features/app/composables/pageFrame'
import { offerPendingChanges, type PendingApply } from '@/features/app/composables/pendingChanges'
import { useMessage } from '@/lib/useMessage'
import type { ServiceControlSlice } from '@/store/slices'
import type { Message } from '@shared/i18n/message'
import { tabbedPages, type TabbedPageId } from '../pages'

/**
 * The frame of every tab of a page of tabs (virtual devices, tunnels, virtual
 * IPs, hostwatch, and neighbors without tabs): the title, with the controls of the page's service if it
 * has one, the tabs, the pending-changes bar of the tab's records, if
 * they have changes to apply, and why the tab could not load. Under a
 * `PageFrame` (the page's parent route), only why the tab could not load.
 */
const props = defineProps<{
  page: TabbedPageId
  error?: Message[] | null
  /** Loads again what failed. */
  retry?: () => Promise<unknown>
  apply?: PendingApply
  /** Start, stop and restart of the page's service, next to the title. */
  control?: ServiceControlSlice
}>()
defineSlots<{ default(): unknown }>()

const { t } = useTranslation()
const { render } = useMessage()

const tabs = computed(() =>
  tabbedPages[props.page].tabs.map(({ labelKey, to }) => ({ label: t(labelKey), to }))
)
const views = computed(() => {
  const page = tabbedPages[props.page]
  return 'viewsKey' in page ? t(page.viewsKey) : ''
})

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

// The pending-changes sheet is the app shell's: it stays open from tab to tab.
offerPendingChanges(`interfaces:${props.page}`, () => props.apply)
</script>

<template>
  <div>
    <template v-if="!frame">
      <div class="d-flex flex-wrap align-center justify-space-between ga-2 mb-3">
        <h1
          ref="heading"
          class="text-title-large mb-0"
          tabindex="-1"
        >
          {{ $t(tabbedPages[page].titleKey) }}
        </h1>
        <div class="d-flex flex-wrap align-center ga-2">
          <PendingChangesButton />
          <ServiceControls
            v-if="control"
            :control="control"
          />
        </div>
      </div>
      <div class="d-flex flex-wrap align-start gc-3">
        <PanelTabs
          v-if="tabs.length > 0"
          :label="views"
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
