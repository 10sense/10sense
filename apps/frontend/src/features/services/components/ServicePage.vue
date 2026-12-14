<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useTranslation } from 'i18next-vue'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import PanelTabs from '@/features/app/components/panel/PanelTabs.vue'
import PendingChangesBar from '@/features/app/components/PendingChangesBar.vue'
import ServiceControls from '@/features/app/components/ServiceControls.vue'
import PageActions from '@/features/settings/components/common/PageActions.vue'
import { keepFocus } from '@/features/settings/components/common/keepFocus'
import { useMessage } from '@/lib/useMessage'
import type { ApplySlice, ServiceControlSlice } from '@/store/slices'
import type { Message } from '@shared/i18n/message'
import { servicePages, type ServicePageId } from '../pages'

/**
 * The frame of every tab of a service: the page's title with the service's
 * controls, its tabs and actions, the pending-changes bar, and why the tab
 * could not load.
 */
const props = defineProps<{
  page: ServicePageId
  error?: Message[] | null
  /** Loads again what failed. */
  retry?: () => Promise<unknown>
  /** Shows the pending-changes bar of the service. */
  apply?: Pick<ApplySlice, 'pending' | 'applying' | 'error' | 'apply'>
  /** Start, stop and restart of the service, next to the title. */
  control?: ServiceControlSlice
}>()
defineSlots<{
  default(): unknown
  /** Buttons, next to the tabs. */
  actions?(): unknown
}>()

const { t } = useTranslation()
const { render } = useMessage()

const tabs = computed(() =>
  servicePages[props.page].tabs.map(({ labelKey, to }) => ({ label: t(labelKey), to }))
)
const heading = useTemplateRef<HTMLElement>('heading')
function onRetry() {
  // The Retry button goes with the error.
  void keepFocus(
    async () => void (await props.retry?.()),
    () => heading.value
  )
}
function onApply() {
  // The bar disables its button while applying, and goes when that succeeds.
  void keepFocus(
    async () => props.apply?.apply(),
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
        {{ $t(servicePages[page].titleKey) }}
      </h1>
      <ServiceControls
        v-if="control"
        :control="control"
      />
    </div>
    <div class="d-flex flex-wrap align-items-start column-gap-3">
      <PanelTabs
        v-if="tabs.length > 0"
        :label="$t(servicePages[page].viewsKey)"
        :tabs="tabs"
      />
      <PageActions v-if="$slots.actions">
        <slot name="actions" />
      </PageActions>
    </div>
    <template v-if="apply">
      <PendingChangesBar
        :pending="apply.pending"
        :applying="apply.applying"
        :error="apply.error ? render(apply.error) : undefined"
        @apply="onApply"
      />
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
