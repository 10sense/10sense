<script setup lang="ts">
import { computed, inject, useTemplateRef } from 'vue'
import { useTranslation } from 'i18next-vue'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import PanelTabs from '@/features/app/components/panel/PanelTabs.vue'
import PageActions from '@/features/app/components/PageActions.vue'
import PendingChangesButton from '@/features/app/components/PendingChangesButton.vue'
import { keepFocus } from '@/features/app/composables/keepFocus'
import { pageFrameKey } from '@/features/app/composables/pageFrame'
import { offerPendingChanges, type PendingApply } from '@/features/app/composables/pendingChanges'
import { useMessage } from '@/lib/useMessage'
import type { Message } from '@shared/i18n/message'
import { vpnPages, type VpnPageId } from '../pages'

/**
 * The frame of every VPN tab: the page's title, its tabs and actions, the
 * protocol's pending-changes bar, and why the tab could not load. Under a
 * `PageFrame` (the page's parent route), only the tab's own: its actions, sent
 * to the frame, and why it could not load.
 */
const props = defineProps<{
  page: VpnPageId
  error?: Message[] | null
  /** Loads again what failed. */
  retry?: () => Promise<unknown>
  /** Shows the protocol's pending-changes bar. */
  apply?: PendingApply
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
offerPendingChanges(`vpn:${props.page}`, () => props.apply)
</script>

<template>
  <div>
    <!-- In the frame: the title and tabs are its; the buttons go next to its tabs. -->
    <Teleport
      v-if="frame && $slots.actions"
      defer
      :to="frame.actions"
    >
      <slot name="actions" />
    </Teleport>
    <template v-if="!frame">
      <div class="d-flex flex-wrap align-center justify-space-between ga-2 mb-3">
        <h1
          ref="heading"
          class="text-title-large mb-0"
          tabindex="-1"
        >
          {{ $t(vpnPages[page].titleKey) }}
        </h1>
        <PendingChangesButton />
      </div>
      <div class="d-flex flex-wrap align-start gc-3">
        <PanelTabs
          :label="$t(vpnPages[page].viewsKey)"
          :tabs="tabs"
        />
        <PageActions v-if="$slots.actions">
          <slot name="actions" />
        </PageActions>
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
