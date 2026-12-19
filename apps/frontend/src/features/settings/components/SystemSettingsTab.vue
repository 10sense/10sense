<script setup lang="ts" generic="Form extends object, Options">
import PluginSettingsForm from '@/features/app/components/PluginSettingsForm.vue'
import type { SettingsPageId } from '../pages'
import type { SystemTab } from '@/features/app/stores/systemTab'
import SettingsPage from './SettingsPage.vue'

/**
 * A settings tab served by the os-10sense plugin. Without the plugin the tab is
 * shown like any other without an API: empty and disabled.
 */
defineProps<{
  page: SettingsPageId
  tab: SystemTab<Form, Options>
  /** A field's element has the id `<idPrefix>-<field>`. */
  idPrefix: string
  fieldLabel: (field: string) => string
}>()
defineSlots<{
  /** The tab's cards. */
  default(props: { form: Form; options: Options; errors: Record<string, string> }): unknown
}>()
</script>

<template>
  <SettingsPage
    :page="page"
    :no-api="tab.missing"
    :save="tab.missing"
    :error="tab.missing ? undefined : tab.settings.loadError"
    :retry="tab.settings.load"
  >
    <PluginSettingsForm
      :tab="tab"
      :id-prefix="idPrefix"
      :field-label="fieldLabel"
    >
      <template #default="{ form, options, errors }">
        <slot
          :form="form"
          :options="options"
          :errors="errors"
        />
      </template>
    </PluginSettingsForm>
  </SettingsPage>
</template>
