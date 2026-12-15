<script setup lang="ts" generic="Form extends object, Options">
import { computed, provide, useId, useTemplateRef } from 'vue'
import { BButton } from 'bootstrap-vue-next'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import PendingChangesBar from '@/features/app/components/PendingChangesBar.vue'
import { useMessage } from '@/lib/useMessage'
import type { ApplySlice, ListSlice, SettingsFormSlice } from '@/store/slices'
import { settingsPages, type SettingsPageId } from '../pages'
import ApiNotice from '@/features/app/components/ApiNotice.vue'
import PageActions from '@/features/app/components/PageActions.vue'
import { keepFocus } from '@/features/app/composables/keepFocus'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import SettingsTabs from './SettingsTabs.vue'
import { tabNoticeKey } from '@/features/app/components/apiNotice'

/**
 * The frame of every settings tab: the page's title and tabs, its actions, and
 * the states of what the tab shows. The tab passes its store's slices and loads
 * them when it is mounted; the page shows their state and calls them for Save,
 * Apply and Retry.
 *
 * - A form tab passes `form` and puts its cards in the `form` slot. It has Save.
 * - A static tab (the firewall has no API for it) sets `no-api`, and `save` where
 *   it has a Save button, which is disabled.
 * - A list tab passes `list`, and `apply` where its changes need a reconfigure.
 *
 * Everything but a form tab's cards goes in the default slot.
 */
type Frame = {
  page: SettingsPageId
}
type FormTab = {
  form: SettingsFormSlice<Form, Options>
  /** A field's element has the id `<idPrefix>-<field>`. */
  idPrefix: string
  /** The field's label, for the error summary. */
  fieldLabel: (field: string) => string
  noApi?: false
  save?: false
  list?: undefined
  apply?: undefined
}
type NoForm = { form?: undefined; idPrefix?: undefined; fieldLabel?: undefined }
type StaticTab = NoForm & {
  /** The firewall has no API for this tab: says so and disables its cards. */
  noApi: true
  /** Shows a disabled Save. */
  save?: boolean
  list?: undefined
  apply?: undefined
}
type ListTab = NoForm & {
  /** Shows why the list could not be loaded. */
  list?: Pick<ListSlice<unknown>, 'error' | 'load'>
  /** Shows the pending-changes bar. */
  apply?: Pick<ApplySlice, 'pending' | 'applying' | 'error' | 'apply'>
  noApi?: false
  save?: false
}

const props = defineProps<Frame & (FormTab | StaticTab | ListTab)>()
defineSlots<{
  default?(): unknown
  /** The cards of a form tab, rendered once the form is loaded. */
  form?(props: { form: Form; options: Options; errors: Record<string, string> }): unknown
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

const loadError = computed(() => props.form?.loadError ?? props.list?.error)
function retry() {
  // The Retry button goes with the error.
  void keepFocus(
    async () => (props.form ?? props.list)?.load(),
    () => heading.value
  )
}

function applyChanges() {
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
    <template v-if="apply">
      <PendingChangesBar
        :pending="apply.pending"
        :applying="apply.applying"
        :error="apply.error ? render(apply.error) : undefined"
        @apply="applyChanges"
      />
    </template>
    <div role="alert">
      <LoadErrorAlert
        v-if="loadError"
        :message="render(loadError)"
        @retry="retry"
      />
    </div>

    <slot />
    <SettingsForm
      v-if="props.form"
      :form="props.form"
      :id-prefix="props.idPrefix"
      :field-label="props.fieldLabel"
    >
      <template #default="values">
        <slot
          name="form"
          v-bind="values"
        />
      </template>
    </SettingsForm>
    <div
      v-else-if="save"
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
