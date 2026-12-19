<script setup lang="ts" generic="Form extends object, Options">
import { onMounted } from 'vue'
import type { SystemTab } from '@/features/settings/stores/system/tab'
import SettingsForm from './SettingsForm.vue'

/**
 * The form of a tab that the os-10sense plugin serves (`systemTab`). Without
 * the plugin it shows the cards with an empty form, for the page to disable
 * (`tab.missing`: its `no-api`). Loads the tab when it is mounted.
 */
const props = defineProps<{
  tab: SystemTab<Form, Options>
  /** A field's element has the id `<idPrefix>-<field>`. */
  idPrefix: string
  fieldLabel: (field: string) => string
  /** The submit button's text, where Save does more; Save by default. */
  submitLabel?: string
}>()
defineSlots<{
  /** The tab's cards. */
  default(props: { form: Form; options: Options; errors: Record<string, string> }): unknown
}>()

onMounted(() => void props.tab.settings.load())
</script>

<template>
  <slot
    v-if="tab.missing"
    :form="tab.blank.form"
    :options="tab.blank.options"
    :errors="{}"
  />
  <SettingsForm
    v-else
    :form="tab.settings"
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
  </SettingsForm>
</template>
