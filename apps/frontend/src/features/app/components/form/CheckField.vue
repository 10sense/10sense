<script setup lang="ts">
import { computed } from 'vue'
import HelpTip from './HelpTip.vue'
import { BFormCheckbox, BFormInvalidFeedback } from 'bootstrap-vue-next'

/** Labelled checkbox (or switch) with an (i) help popover and an error message. */
const props = defineProps<{
  id: string
  label: string
  help?: string
  error?: string
  switch?: boolean
}>()
const model = defineModel<boolean>({ required: true })

const describedBy = computed(
  () =>
    [props.help && `${props.id}-help`, props.error && `${props.id}-error`]
      .filter(Boolean)
      .join(' ') || undefined
)
</script>

<template>
  <div class="mb-3">
    <div class="d-flex align-items-center gap-1">
      <BFormCheckbox
        :id="id"
        v-model="model"
        :unchecked-value="false"
        class="mb-0"
        :switch="props.switch"
        :state="error ? false : null"
        :role="props.switch ? 'switch' : undefined"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
      >
        {{ label }}
      </BFormCheckbox>
      <HelpTip
        v-if="help"
        :id="`${id}-help`"
        :label="label"
        :text="help"
      />
    </div>
    <BFormInvalidFeedback
      v-if="error"
      :id="`${id}-error`"
      force-show
    >
      {{ error }}
    </BFormInvalidFeedback>
  </div>
</template>
