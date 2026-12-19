<script setup lang="ts">
import { computed } from 'vue'
import type { Option } from '@shared/zod/common.dto'
import FieldFrame from '@/features/app/components/form/FieldFrame.vue'
import { useFieldState } from '@/features/app/components/form/useFieldState'

/**
 * A rule's network, as upstream's network selector: an alias or a network of
 * the firewall (`options`, by label), or an address or network typed in. A
 * value the options don't have shows as typed.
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
        :model-value="model"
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
