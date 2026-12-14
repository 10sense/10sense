<script setup lang="ts">
import RequiredMark from './RequiredMark.vue'
import { computed } from 'vue'
import HelpTip from './HelpTip.vue'
import { BFormInput, BFormInvalidFeedback, BInputGroup } from 'bootstrap-vue-next'

/**
 * Labelled text input with an (i) help popover and a server/client error
 * message. The `prepend` and `append` slots add buttons joined to the input,
 * before and after it.
 */
const props = defineProps<{
  id: string
  label: string
  /** Marks the label: the field must have a value. */
  required?: boolean
  /** Passed its checks: the control shows so. */
  valid?: boolean
  help?: string
  error?: string
  placeholder?: string
  type?: 'text' | 'password'
  /** Defaults to "off", and to "new-password" for a password. */
  autocomplete?: string
  inputmode?: 'text' | 'numeric' | 'decimal'
  readonly?: boolean
}>()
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
    <component :is="$slots.prepend || $slots.append ? BInputGroup : 'div'">
      <slot name="prepend" />
      <BFormInput
        :id="id"
        v-model="model"
        :type="type ?? 'text'"
        :state="error ? false : valid ? true : null"
        :aria-describedby="describedBy"
        :placeholder="placeholder"
        :inputmode="inputmode"
        :readonly="readonly"
        :autocomplete="autocomplete ?? (type === 'password' ? 'new-password' : 'off')"
      />
      <slot name="append" />
    </component>
    <BFormInvalidFeedback
      v-if="error"
      :id="`${id}-error`"
      force-show
    >
      {{ error }}
    </BFormInvalidFeedback>
  </div>
</template>
