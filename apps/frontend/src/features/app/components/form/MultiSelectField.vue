<script setup lang="ts">
import { useFieldState } from './useFieldState'
import RequiredMark from './RequiredMark.vue'
import { computed } from 'vue'
import HelpTip from './HelpTip.vue'
import CheckboxOptions from './CheckboxOptions.vue'
import MultiSelectDialog from './MultiSelectDialog.vue'
import MultiSelectDisclosure from './MultiSelectDisclosure.vue'
import type { GroupOf } from './multiSelectOptions'
import type { Option } from '@shared/zod/common.dto'

/**
 * Labelled multiple choice: one checkbox per option in a fieldset, with an (i)
 * help popover and an error message. The model holds the selected values, in
 * the order they were chosen. More than `MAX_SHOWN` options, or `collapsed`, are closed at first,
 * behind a button that shows what is selected. With `groupOf` they are in a dialog, in groups. The fieldset takes focus by script only, so that an
 * error summary can link to it.
 *
 * The fieldset and legend name the checkboxes as a group, which Vuetify's
 * fields do not do.
 */
const props = defineProps<{
  id: string
  label: string
  /** The field's key: inside a form, its message and required state come from the form's checks. */
  name?: string
  /** Marks the label: the field must have a value. */
  required?: boolean
  options: Option[]
  help?: string
  error?: string
  /** Renders closed, behind the button, whatever the number of options. */
  collapsed?: boolean
  /** Puts the options in a dialog, under the groups it names, whatever their number. */
  groupOf?: GroupOf
  /** Disables the whole field, its help button included. */
  disabled?: boolean
  /** Ids of more descriptions, such as a notice; added to the help and error. */
  ariaDescribedby?: string
}>()
const model = defineModel<string[]>({ required: true })

/** With more options than this, the field renders closed. */
const MAX_SHOWN = 15

const { error, required } = useFieldState(props)
const describedBy = computed(
  () =>
    [props.help && `${props.id}-help`, error.value && `${props.id}-error`, props.ariaDescribedby]
      .filter(Boolean)
      .join(' ') || undefined
)
</script>

<template>
  <fieldset
    :id="id"
    class="field"
    tabindex="-1"
    :disabled="disabled"
    :aria-describedby="describedBy"
    :aria-invalid="error && options.length === 0 ? 'true' : undefined"
  >
    <legend
      :id="`${id}-legend`"
      class="multi-select-legend field-label mb-1 me-1"
    >
      {{ label
      }}<RequiredMark
        v-if="required"
        :filled="model.length > 0"
      />
    </legend>
    <!-- Outside the legend, or the button would be part of the group's name. -->
    <div
      v-if="help"
      class="multi-select-help"
    >
      <HelpTip
        :id="`${id}-help`"
        :label="label"
        :text="help"
      />
    </div>
    <p
      v-if="options.length === 0"
      class="text-body-medium text-medium-emphasis mb-0"
    >
      {{ $t('app.multiselect.no_options') }}
    </p>
    <MultiSelectDialog
      v-else-if="groupOf"
      :id="id"
      v-model="model"
      :label="label"
      :options="options"
      :group-of="groupOf"
      :labelledby="`${id}-legend`"
      :describedby="describedBy"
      :invalid="!!error"
      :disabled="disabled"
    />
    <MultiSelectDisclosure
      v-else-if="collapsed || options.length > MAX_SHOWN"
      :id="id"
      v-model="model"
      class="multi-select-options"
      :options="options"
      :labelledby="`${id}-legend`"
      :describedby="describedBy"
      :invalid="!!error"
      :disabled="disabled"
    />
    <CheckboxOptions
      v-else
      v-model="model"
      class="multi-select-options"
      :options="options"
      :invalid="!!error"
    />
    <div
      :id="`${id}-error`"
      class="field-message text-error"
    >
      {{ error || '\u00a0' }}
    </div>
  </fieldset>
</template>

<style scoped>
/* The legend floats, so that the help button goes beside it. */
.multi-select-legend {
  float: left;
  width: auto;
}
.multi-select-help {
  clear: none;
}
.multi-select-options {
  clear: both;
}
</style>
