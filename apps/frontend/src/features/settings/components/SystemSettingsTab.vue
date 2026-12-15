<script setup lang="ts" generic="Form extends object, Options">
import { onMounted } from 'vue'
import type { SettingsPageId } from '../pages'
import type { SystemTab } from '../stores/system/tab'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import SettingsPage from './SettingsPage.vue'

/**
 * A settings tab served by the os-10sense plugin. Without the plugin the tab is
 * shown like any other without an API: empty and disabled.
 */
const props = defineProps<{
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

onMounted(() => void props.tab.settings.load())
</script>

<template>
  <SettingsPage
    v-if="tab.missing"
    :page="page"
    no-api
    save
  >
    <slot
      :form="tab.blank.form"
      :options="tab.blank.options"
      :errors="{}"
    />
  </SettingsPage>
  <SettingsPage
    v-else
    :page="page"
    :error="tab.settings.loadError"
    :retry="tab.settings.load"
  >
    <SettingsForm
      :form="tab.settings"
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
    </SettingsForm>
  </SettingsPage>
</template>
