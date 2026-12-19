<script setup lang="ts" generic="Form extends object, Options">
import PluginSettingsForm from './PluginSettingsForm.vue'
import type { SystemTab } from '@/features/app/stores/systemTab'
import TabPage from './TabPage.vue'

/**
 * A settings tab served by the os-10sense plugin (`systemTab`), in Settings or
 * in a service. Without the plugin the tab is shown like any other without an
 * API: empty and disabled.
 */
defineProps<{
  tab: SystemTab<Form, Options>
  /** A field's element has the id `<idPrefix>-<field>`. */
  idPrefix: string
  fieldLabel: (field: string) => string
  /** The submit button's text, where Save does more (a service's Apply). */
  submitLabel?: string
}>()
defineSlots<{
  /** The tab's cards. */
  default(props: { form: Form; options: Options; errors: Record<string, string> }): unknown
}>()
</script>

<template>
  <TabPage
    :no-api="tab.missing"
    :save="tab.missing"
    :error="tab.missing ? undefined : tab.settings.loadError"
    :retry="tab.settings.load"
  >
    <PluginSettingsForm
      :tab="tab"
      :id-prefix="idPrefix"
      :field-label="fieldLabel"
      :submit-label="submitLabel"
    >
      <template #default="{ form, options, errors }">
        <slot
          :form="form"
          :options="options"
          :errors="errors"
        />
      </template>
    </PluginSettingsForm>
  </TabPage>
</template>
