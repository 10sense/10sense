<script setup lang="ts">
import { computed, provide, useId, useTemplateRef } from 'vue'
import { BButton } from 'bootstrap-vue-next'
import ApiNotice from '@/features/app/components/ApiNotice.vue'
import { tabNoticeKey } from '@/features/app/components/apiNotice'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import PageActions from '@/features/app/components/PageActions.vue'
import PendingChangesBar from '@/features/app/components/PendingChangesBar.vue'
import { keepFocus } from '@/features/app/composables/keepFocus'
import { useMessage } from '@/lib/useMessage'
import type { ApplySlice } from '@/store/slices'
import type { Message } from '@shared/i18n/message'
import { settingsPages, type SettingsPageId } from '../pages'
import SettingsTabs from './SettingsTabs.vue'

/**
 * The frame of every settings tab: the page's title and tabs, its actions, the
 * pending-changes bar of what it edits, and why the tab could not load. The tab
 * passes its store's state and loads it when it is mounted.
 *
 * A form tab puts a `SettingsForm` in the default slot. A static tab (the
 * firewall has no API for it) sets `no-api`, and `save` where it has a Save
 * button, which is disabled.
 */
const props = defineProps<{
  page: SettingsPageId
  error?: Message[] | null
  /** Loads again what failed. */
  retry?: () => Promise<unknown>
  /** Shows the pending-changes bar of what the tab edits. */
  apply?: Pick<ApplySlice, 'pending' | 'applying' | 'error' | 'apply'>
  /** The firewall has no API for this tab: says so and disables its cards. */
  noApi?: boolean
  /** Shows a disabled Save, on a static tab. */
  save?: boolean
}>()
defineSlots<{
  default?(): unknown
  /** Buttons, next to the tabs. */
  actions?(): unknown
}>()

const { render } = useMessage()

const noticeId = useId()
provide(
  tabNoticeKey,
  computed(() => (props.noApi ? noticeId : undefined))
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
  // PendingChangesBar disables its button while applying, and goes when that succeeds.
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
      {{ $t(settingsPages[page].titleKey) }}
    </h1>
    <div class="d-flex align-items-start gap-3">
      <SettingsTabs :page="page" />
      <PageActions v-if="$slots.actions">
        <slot name="actions" />
      </PageActions>
    </div>

    <ApiNotice
      v-if="noApi"
      :id="noticeId"
      level="tab"
      class="settings-width"
    />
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
    <div
      v-if="save"
      class="settings-width d-flex justify-content-end mb-3"
    >
      <BButton
        variant="primary"
        disabled
        :aria-describedby="noticeId"
      >
        {{ $t('common.save') }}
      </BButton>
    </div>
  </div>
</template>

<style scoped>
.settings-width {
  max-width: 40rem;
}
</style>
