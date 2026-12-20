<script setup lang="ts">
import { computed } from 'vue'
import type { Option } from '@shared/zod/common.dto'
import FieldFrame from '@/features/app/components/form/FieldFrame.vue'
import { useFieldState } from '@/features/app/components/form/useFieldState'

/**
 * A rule's network or port, as upstream's network and port selectors: one of
 * `options` (an alias, a network of the firewall, a well-known port), chosen by
 * its label, or a value typed in. A value the options don't have shows as typed.
 *
 * `multiple` (filter rules' networks): several, as chips, kept comma separated.
 * "any" stands alone, as upstream's: choosing it replaces the others, and
 * choosing another replaces it.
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
  multiple?: boolean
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
const valueOf = (value: string | Option | null) =>
  (typeof value === 'string' ? value : (value?.value ?? '')).trim()
function update(value: string | Option | null) {
  model.value = valueOf(value)
}

/** The values, while `multiple`. */
const values = computed(() => model.value.split(',').filter(Boolean))
/** Values the options do not have stay, as typed. */
const manyItems = computed(() => {
  const known = new Set(props.options.map(({ value }) => value))
  return [
    ...props.options,
    ...values.value.filter((v) => !known.has(v)).map((v) => ({ value: v, label: v })),
  ]
})
const alone = 'any'
function updateMany(chosen: (string | Option)[] | null) {
  let next = [...new Set((chosen ?? []).map(valueOf).filter(Boolean))]
  const added = next.filter((value) => !values.value.includes(value))
  if (added.includes(alone)) next = [alone]
  else if (next.length > 1) next = next.filter((value) => value !== alone)
  model.value = next.join(',')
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
        v-if="multiple"
        :id="id"
        :model-value="values"
        :items="manyItems"
        item-title="label"
        item-value="value"
        :return-object="false"
        :placeholder="placeholder"
        :delimiters="[',', ' ']"
        :error="!!error"
        :aria-describedby="describedBy"
        :aria-invalid="error ? 'true' : undefined"
        autocomplete="off"
        spellcheck="false"
        multiple
        chips
        hide-details
        @update:model-value="updateMany"
      >
        <template #chip="{ props: chipProps, internalItem: item }">
          <v-chip
            v-bind="chipProps"
            :close-label="$t('app.multiselect.remove', { value: item.title })"
            closable
          />
        </template>
      </v-combobox>
      <v-combobox
        v-else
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
