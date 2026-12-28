<script setup lang="ts">
import { useFieldState } from './useFieldState'
import { computed } from 'vue'
import type { Option } from '@shared/zod/common.dto'
import InterfaceMultiselect from '@/features/app/components/interfaces/InterfaceMultiselect.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import FieldFrame from './FieldFrame.vue'

/**
 * Labelled choice of interfaces, as badges in the colours they have on every
 * page. The model holds option values (`lan`, `opt1`); the badges show their
 * labels, which are the interfaces' names.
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
  /** Shown while none is chosen. */
  placeholder?: string
  error?: string
}>()
const model = defineModel<string[]>({ required: true })
const { error, required } = useFieldState(props)

const labels = computed(() => props.options.map((o) => o.label))
useNetworkInterfaceColors(labels)

const chosen = computed({
  get: () => props.options.filter((o) => model.value.includes(o.value)).map((o) => o.label),
  set: (names: string[]) => {
    model.value = props.options.filter((o) => names.includes(o.label)).map((o) => o.value)
  },
})
</script>

<template>
  <FieldFrame
    :id="id"
    v-slot="{ describedBy }"
    :label="label"
    :required="required"
    :filled="model.length > 0"
    :help="help"
    :error="error"
  >
    <InterfaceMultiselect
      :id="id"
      v-model="chosen"
      :options="labels"
      :placeholder="placeholder"
      :describedby="describedBy"
      :invalid="!!error"
    />
  </FieldFrame>
</template>
