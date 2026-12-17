<script setup lang="ts">
import { computed, inject, provide, useId, useTemplateRef } from 'vue'
import ApiNotice from '@/features/app/components/ApiNotice.vue'
import { tabNoticeKey } from '@/features/app/components/apiNotice'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import PageActions from '@/features/app/components/PageActions.vue'
import PendingChangesButton from '@/features/app/components/PendingChangesButton.vue'
import { keepFocus } from '@/features/app/composables/keepFocus'
import { pageFrameKey } from '@/features/app/composables/pageFrame'
import { offerPendingChanges, type PendingApply } from '@/features/app/composables/pendingChanges'
import { useMessage } from '@/lib/useMessage'
import type { Message } from '@shared/i18n/message'
import { settingsPages, type SettingsPageId } from '../pages'
import SettingsTabs from './SettingsTabs.vue'

/**
 * The frame of every settings tab: the page's title and tabs, its actions, the
 * pending-changes bar of what it edits, and why the tab could not load. The tab
 * passes its store's state and loads it when it is mounted. Under a
 * `PageFrame` (the page's parent route), the title and tabs are the frame's
 * and the tab's actions go there.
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
  apply?: PendingApply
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
offerPendingChanges(`settings:${props.page}`, () => props.apply)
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
          {{ $t(settingsPages[page].titleKey) }}
        </h1>
        <PendingChangesButton />
      </div>
      <div class="d-flex align-start ga-3">
        <SettingsTabs :page="page" />
        <PageActions v-if="$slots.actions">
          <slot name="actions" />
        </PageActions>
      </div>
    </template>

    <ApiNotice
      v-if="noApi"
      :id="noticeId"
      level="tab"
      class="settings-width"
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
      class="settings-width d-flex justify-end mb-3"
    >
      <v-btn
        color="primary"
        variant="flat"
        disabled
        :aria-describedby="noticeId"
      >
        {{ $t('common.save') }}
      </v-btn>
    </div>
  </div>
</template>

<style scoped>
.settings-width {
  max-width: 40rem;
}
</style>
