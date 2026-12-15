<script setup lang="ts">
import RequiredMark from './RequiredMark.vue'
import { computed } from 'vue'
import HelpTip from './HelpTip.vue'
import CheckboxOptions from './CheckboxOptions.vue'
import MultiSelectDisclosure from './MultiSelectDisclosure.vue'
import type { Option } from '@shared/zod/common.dto'
import { BFormInvalidFeedback } from 'bootstrap-vue-next'

/**
 * Labelled multiple choice: one checkbox per option in a fieldset, with an (i)
 * help popover and an error message. The model holds the selected values, in
 * the order they were chosen. More than `MAX_SHOWN` options, or `collapsed`, are closed at first,
 * behind a button that shows what is selected. The fieldset takes focus by script only, so that an
 * error summary can link to it.
 *
 * The fieldset and legend are written out because of two bugs in
 * bootstrap-vue-next 1.5.0:
 * - BFormGroup without `label-for` renders a `<label for>` aimed at the first
 *   checkbox instead of a fieldset and legend, and does not tie its
 *   description to the group.
 * - BFormCheckboxGroup is a `role="group"` without a name.
 */
const props = defineProps<{
  id: string
  label: string
  /** Marks the label: the field must have a value. */
  required?: boolean
  options: Option[]
  help?: string
  error?: string
  /** Renders closed, behind the button, whatever the number of options. */
  collapsed?: boolean
  /** Disables the whole field, its help button included. */
  disabled?: boolean
  /** Ids of more descriptions, such as a notice; added to the help and error. */
  ariaDescribedby?: string
}>()
const model = defineModel<string[]>({ required: true })

/** With more options than this, the field renders closed. */
const MAX_SHOWN = 15

const describedBy = computed(
  () =>
    [props.help && `${props.id}-help`, props.error && `${props.id}-error`, props.ariaDescribedby]
      .filter(Boolean)
      .join(' ') || undefined
)
</script>

<template>
  <fieldset
    :id="id"
    class="mb-3"
    tabindex="-1"
    :disabled="disabled"
    :aria-describedby="describedBy"
  >
    <legend
      :id="`${id}-legend`"
      class="multi-select-legend fs-6 mb-2 me-1"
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
    <MultiSelectDisclosure
      v-if="collapsed || options.length > MAX_SHOWN"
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
    <BFormInvalidFeedback
      v-if="error"
      :id="`${id}-error`"
      force-show
    >
      {{ error }}
    </BFormInvalidFeedback>
  </fieldset>
</template>

<style scoped>
/* Bootstrap floats a legend at full width; the help button goes beside it. */
.multi-select-legend {
  width: auto;
}
.multi-select-help {
  clear: none;
}
.multi-select-options {
  clear: both;
}
</style>
