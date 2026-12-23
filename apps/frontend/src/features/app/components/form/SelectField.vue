<script setup lang="ts">
import { computed } from 'vue'
import type { Option } from '@shared/zod/common.dto'
import { selectOnFocus } from '@/features/app/composables/selectOnFocus'
import RequiredMark from './RequiredMark.vue'
import HelpTip from './HelpTip.vue'
import { useFieldState } from './useFieldState'

/**
 * Labelled single choice, searchable as every dropdown is, with an (i) help
 * popover and an error message. An option of the value '' is upstream's
 * "None" entry and stays choosable. Given a `name` inside a form, its message,
 * required and valid state come from the form's checks.
 */
const props = defineProps<{
  id: string
  label: string
  name?: string
  /** Marks the label: the field must have a value. */
  required?: boolean
  /** Passed its checks: the control shows so. */
  valid?: boolean
  options: Option[]
  help?: string
  error?: string
  /** Shown while nothing is chosen. */
  placeholder?: string
  /** A fixed width of the control, e.g. beside another field in a row. */
  width?: string
}>()
const model = defineModel<string>({ required: true })
const { error, required, valid, describedBy } = useFieldState(props)
// A value no option has (e.g. '' without a "None" option) is no choice: Vuetify
// would show it as a chosen option without a label, and no placeholder.
const chosen = computed(() =>
  props.options.some((option) => option.value === model.value) ? model.value : null
)
</script>

<template>
  <div class="field">
    <div class="d-flex align-center ga-1 mb-1">
      <label
        :id="`${id}-label`"
        :for="id"
        class="field-label"
        >{{ label
        }}<RequiredMark
          v-if="required"
          :filled="model !== ''"
      /></label>
      <HelpTip
        v-if="help"
        :id="`${id}-help`"
        :label="label"
        :text="help"
      />
    </div>
    <!-- Escape closes the list, not the drawer around it. -->
    <div @keydown.esc.stop>
      <v-autocomplete
        :id="id"
        :model-value="chosen"
        :name="name"
        :items="options"
        item-title="label"
        item-value="value"
        :width="width"
        :placeholder="placeholder ?? $t('app.multiselect.select')"
        :error-messages="error"
        :base-color="valid ? 'success' : undefined"
        :color="valid ? 'success' : undefined"
        :aria-describedby="describedBy"
        :aria-invalid="error ? 'true' : undefined"
        hide-details
        @focus="selectOnFocus"
        @update:model-value="model = $event ?? ''"
      />
    </div>
    <div
      :id="`${id}-error`"
      class="field-message text-error"
    >
      {{ error || '\u00a0' }}
    </div>
  </div>
</template>
