<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useTranslation } from 'i18next-vue'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import PanelTabs from '@/features/app/components/panel/PanelTabs.vue'
import PendingChangesBar from '@/features/app/components/PendingChangesBar.vue'
import { keepFocus } from '@/features/settings/components/common/keepFocus'
import { useMessage } from '@/lib/useMessage'
import type { ApplySlice } from '@/store/slices'
import type { Message } from '@shared/i18n/message'
import { routingPages, type RoutingPageId } from '../pages'

/**
 * The frame of every Routing page: its title and tabs, the pending-changes bar
 * of what it edits, and why it could not load.
 */
const props = defineProps<{
  page: RoutingPageId
  error?: Message[] | null
  /** Loads again what failed. */
  retry?: () => Promise<unknown>
  /** Shows the pending-changes bar of what the page edits. */
  apply?: Pick<ApplySlice, 'pending' | 'applying' | 'error' | 'apply'>
}>()
defineSlots<{ default(): unknown }>()

const { t } = useTranslation()
const { render } = useMessage()

const def = computed(() => routingPages[props.page])
const tabs = computed(() => def.value.tabs.map(({ labelKey, to }) => ({ label: t(labelKey), to })))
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
      {{ $t(def.titleKey) }}
    </h1>
    <!-- The flex row sizes the tab bar to its tabs, as on the VPN pages. -->
    <div
      v-if="'viewsKey' in def"
      class="d-flex flex-wrap align-items-start column-gap-3"
    >
      <PanelTabs
        :label="$t(def.viewsKey)"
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
