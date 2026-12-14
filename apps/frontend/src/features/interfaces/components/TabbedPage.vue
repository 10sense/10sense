<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useTranslation } from 'i18next-vue'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import PanelTabs from '@/features/app/components/panel/PanelTabs.vue'
import PendingChangesBar from '@/features/app/components/PendingChangesBar.vue'
import ServiceControls from '@/features/app/components/ServiceControls.vue'
import { keepFocus } from '@/features/settings/components/common/keepFocus'
import { useMessage } from '@/lib/useMessage'
import type { ApplySlice, ServiceControlSlice } from '@/store/slices'
import type { Message } from '@shared/i18n/message'
import { tabbedPages, type TabbedPageId } from '../pages'

/**
 * The frame of every tab of a page of tabs (virtual devices, tunnels, virtual
 * IPs, hostwatch, and neighbors without tabs): the title, with the controls of the page's service if it
 * has one, the tabs, the pending-changes bar of the tab's records, if
 * they have changes to apply, and why the tab could not load.
 */
const props = defineProps<{
  page: TabbedPageId
  error?: Message[] | null
  /** Loads again what failed. */
  retry?: () => Promise<unknown>
  apply?: Pick<ApplySlice, 'pending' | 'applying' | 'error' | 'apply'>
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

const heading = useTemplateRef<HTMLElement>('heading')
function onRetry() {
  // The Retry button goes with the error.
  void keepFocus(
    async () => void (await props.retry?.()),
    () => heading.value
  )
}
function onApply() {
  void keepFocus(
    async () => void (await props.apply?.apply()),
    () => heading.value
  )
}
</script>

<template>
  <div>
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
      <h1
        ref="heading"
        class="h5 mb-0"
        tabindex="-1"
      >
        {{ $t(tabbedPages[page].titleKey) }}
      </h1>
      <ServiceControls
        v-if="control"
        :control="control"
      />
    </div>
    <div class="d-flex flex-wrap align-items-start column-gap-3">
      <PanelTabs
        v-if="tabs.length > 0"
        :label="views"
        :tabs="tabs"
      />
    </div>
    <PendingChangesBar
      v-if="apply"
      :pending="apply.pending"
      :applying="apply.applying"
      :error="apply.error ? render(apply.error) : undefined"
      @apply="onApply"
    />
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
