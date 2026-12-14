<script setup lang="ts">
import RequiredMark from './RequiredMark.vue'
import { computed } from 'vue'
import HelpTip from './HelpTip.vue'
import { BFormInvalidFeedback, BFormTextarea } from 'bootstrap-vue-next'

/** Labelled multi-line text input with an (i) help popover and an error message. */
const props = withDefaults(
  defineProps<{
    id: string
    label: string
    /** Marks the label: the field must have a value. */
    required?: boolean
    /** Passed its checks: the control shows so. */
    valid?: boolean
    help?: string
    error?: string
    placeholder?: string
    readonly?: boolean
    /** Height in lines; the user can drag it taller. */
    rows?: number
    /** For keys, certificates and the like: fixed-width and not spell-checked. */
    monospace?: boolean
  }>(),
  { help: undefined, error: undefined, placeholder: undefined, rows: 4 }
)
const model = defineModel<string>({ required: true })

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
        :for="id"
        class="form-label mb-0"
        >{{ label
        }}<RequiredMark
          v-if="required"
          :filled="model.trim() !== ''"
      /></label>
      <HelpTip
        v-if="help"
        :id="`${id}-help`"
        :label="label"
        :text="help"
      />
    </div>
    <!-- No spell check for monospace: browsers may send the text to a service. -->
    <BFormTextarea
      :id="id"
      v-model="model"
      :class="{ 'font-monospace': monospace }"
      :state="error ? false : valid ? true : null"
      :aria-describedby="describedBy"
      :placeholder="placeholder"
      :readonly="readonly"
      :rows="rows"
      :autocapitalize="monospace ? 'off' : undefined"
      :spellcheck="monospace ? false : undefined"
      autocomplete="off"
    />
    <BFormInvalidFeedback
      v-if="error"
      :id="`${id}-error`"
      force-show
    >
      {{ error }}
    </BFormInvalidFeedback>
  </div>
</template>
