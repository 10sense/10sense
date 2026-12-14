<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useTranslation } from 'i18next-vue'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import PanelTabs from '@/features/app/components/panel/PanelTabs.vue'
import PendingChangesBar from '@/features/app/components/PendingChangesBar.vue'
import PageActions from '@/features/settings/components/common/PageActions.vue'
import { keepFocus } from '@/features/settings/components/common/keepFocus'
import { useMessage } from '@/lib/useMessage'
import type { ApplySlice } from '@/store/slices'
import type { Message } from '@shared/i18n/message'
import { vpnPages, type VpnPageId } from '../pages'

/**
 * The frame of every VPN tab: the page's title, its tabs and actions, the
 * protocol's pending-changes bar, and why the tab could not load.
 */
const props = defineProps<{
  page: VpnPageId
  error?: Message[] | null
  /** Loads again what failed. */
  retry?: () => Promise<unknown>
  /** Shows the protocol's pending-changes bar. */
  apply?: Pick<ApplySlice, 'pending' | 'applying' | 'error' | 'apply'>
}>()
defineSlots<{
  default(): unknown
  /** Page-wide controls, next to the tabs. */
  actions?(): unknown
}>()

const { t } = useTranslation()
const { render } = useMessage()

const tabs = computed(() =>
  vpnPages[props.page].tabs.map(({ labelKey, to }) => ({ label: t(labelKey), to }))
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
    <h1
      ref="heading"
      class="h5 mb-3"
      tabindex="-1"
    >
      {{ $t(vpnPages[page].titleKey) }}
    </h1>
    <div class="d-flex flex-wrap align-items-start column-gap-3">
      <PanelTabs
        :label="$t(vpnPages[page].viewsKey)"
        :tabs="tabs"
      />
      <PageActions v-if="$slots.actions">
        <slot name="actions" />
      </PageActions>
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
