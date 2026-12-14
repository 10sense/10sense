<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import Multiselect from '@/features/app/components/multiselect'
import type { Option } from '@shared/zod/common.dto'
import FieldFrame from './FieldFrame.vue'

/**
 * Labelled single choice, as a vue-multiselect (searchable, as every dropdown
 * is), with an (i) help popover and an error message. An option of the value
 * '' is upstream's "None" entry and stays choosable.
 */
const props = defineProps<{
  id: string
  label: string
  /** Marks the label: the field must have a value. */
  required?: boolean
  /** Passed its checks: the control shows so. */
  valid?: boolean
  options: Option[]
  help?: string
  error?: string
  /** Shown while nothing is chosen. */
  placeholder?: string
}>()
const model = defineModel<string>({ required: true })

const current = computed(() => props.options.find(({ value }) => value === model.value) ?? null)

// Starts at the chosen option instead of the first, which Enter would choose.
const select = useTemplateRef<{ pointer: number }>('select')
function onOpen() {
  const at = props.options.findIndex(({ value }) => value === model.value)
  if (select.value) select.value.pointer = Math.max(0, at)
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
    <div
      :class="{ invalid: !!error, valid: !error && valid }"
      @keydown.esc.stop
    >
      <Multiselect
        :id="id"
        ref="select"
        :model-value="current"
        :options="options"
        :custom-label="(option: Option) => option.label"
        track-by="value"
        :allow-empty="false"
        :show-labels="false"
        :max-height="240"
        :placeholder="placeholder ?? $t('app.multiselect.select')"
        :aria-describedby="describedBy"
        :aria-invalid="error ? 'true' : undefined"
        @open="onOpen"
        @update:model-value="model = $event.value"
      >
        <template #noResult>{{ $t('app.multiselect.no_matches') }}</template>
        <template #noOptions>{{ $t('app.multiselect.no_options') }}</template>
      </Multiselect>
    </div>
  </FieldFrame>
</template>

<style scoped lang="scss" src="@/features/app/components/multiselect/field.scss"></style>
<style scoped>
/* Bootstrap's form states, as on the other controls. */
.invalid :deep(.multiselect__tags) {
  border-color: var(--bs-form-invalid-border-color);
}
.valid :deep(.multiselect__tags) {
  border-color: var(--bs-form-valid-border-color);
}
</style>
