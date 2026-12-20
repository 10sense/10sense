<script setup lang="ts">
import { computed } from 'vue'
import type { Option } from '@shared/zod/common.dto'
import FieldFrame from '@/features/app/components/form/FieldFrame.vue'
import { useFieldState } from '@/features/app/components/form/useFieldState'

/**
 * A rule's network or port, as upstream's network and port selectors: one of
 * `options` (an alias, a network of the firewall, a well-known port), chosen by
 * its label, or a value typed in. A value the options don't have shows as typed.
 */
const props = defineProps<{
  id: string
  label: string
  name?: string
  required?: boolean
  valid?: boolean
  help?: string
  error?: string
  placeholder?: string
  options: Option[]
}>()
const model = defineModel<string>({ required: true })
const { error, required } = useFieldState(props)

const items = computed(() =>
  props.options.some(({ value }) => value === model.value) || !model.value
    ? props.options
    : [{ value: model.value, label: model.value }, ...props.options]
)

/**
 * Empty is the empty option where there is one (ports: "any"), else nothing:
 * the combobox would take '' for a value and hide the placeholder.
 */
const shown = computed(() =>
  model.value === '' && !props.options.some(({ value }) => value === '') ? null : model.value
)

/** A choice is its value; typed text, trimmed. */
function update(value: string | Option | null) {
  model.value = (typeof value === 'string' ? value : (value?.value ?? '')).trim()
}
</script>

<template>
  <FieldFrame
    :id="id"
    v-slot="{ describedBy }"
    :label="label"
    :required="required"
    :filled="model !== ''"
    :help="help"
    :error="error"
  >
    <!-- Escape closes the list, not the drawer around it. -->
    <div @keydown.esc.stop>
      <v-combobox
        :id="id"
        :model-value="shown"
        :items="items"
        item-title="label"
        item-value="value"
        :return-object="false"
        :placeholder="placeholder"
        :error="!!error"
        :aria-describedby="describedBy"
        :aria-invalid="error ? 'true' : undefined"
        autocomplete="off"
        spellcheck="false"
        hide-details
        @update:model-value="update"
      />
    </div>
  </FieldFrame>
</template>
