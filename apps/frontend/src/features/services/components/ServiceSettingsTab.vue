<script setup lang="ts" generic="Form extends object, Options">
import PluginSettingsForm from '@/features/app/components/PluginSettingsForm.vue'
import type { SystemTab } from '@/features/settings/stores/system/tab'
import type { ServicePageId } from '../pages'
import ServicePage from './ServicePage.vue'

/**
 * A service's settings tab served by the os-10sense plugin (`systemTab`), as
 * `SystemSettingsTab` is in Settings. Without the plugin the tab is shown
 * empty and disabled.
 */
defineProps<{
  page: ServicePageId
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
  <ServicePage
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
      :submit-label="$t('common.apply')"
    >
      <template #default="{ form, options, errors }">
        <slot
          :form="form"
          :options="options"
          :errors="errors"
        />
      </template>
    </PluginSettingsForm>
  </ServicePage>
</template>
