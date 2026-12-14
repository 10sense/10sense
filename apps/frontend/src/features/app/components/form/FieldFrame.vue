<script setup lang="ts">
import RequiredMark from './RequiredMark.vue'
import { computed } from 'vue'
import { BFormInvalidFeedback } from 'bootstrap-vue-next'
import HelpTip from './HelpTip.vue'

/** Label, help popover and error message around a control given as the slot. */
const props = defineProps<{
  id: string
  label: string
  help?: string
  /** A link after the help, to read more. */
  helpLink?: { href: string; text: string }
  error?: string
  /** Marks the label: the field must have a value. */
  required?: boolean
  /** The field has a value: the mark is muted. */
  filled?: boolean
}>()

const describedBy = computed(
  () =>
    [props.help && `${props.id}-help`, props.error && `${props.id}-error`]
      .filter(Boolean)
      .join(' ') || undefined
)
</script>

<template>
  <div class="mb-3">
    <div class="d-flex align-items-center gap-1 mb-2">
      <label
        :id="`${id}-label`"
        :for="id"
        class="form-label mb-0"
        >{{ label
        }}<RequiredMark
          v-if="required"
          :filled="filled"
      /></label>
      <HelpTip
        v-if="help"
        :id="`${id}-help`"
        :label="label"
        :text="help"
        :link="helpLink"
      />
    </div>
    <slot :described-by="describedBy" />
    <BFormInvalidFeedback
      v-if="error"
      :id="`${id}-error`"
      force-show
    >
      {{ error }}
    </BFormInvalidFeedback>
  </div>
</template>
