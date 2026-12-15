<script setup lang="ts">
import { computed, ref } from 'vue'
import Multiselect from '@/features/app/components/multiselect'
import type { Option } from '@shared/zod/common.dto'
import FieldFrame from './FieldFrame.vue'

/**
 * Several values, as tags in one field: chosen from `options`, or typed in when
 * there are none. Typed text becomes a value on Enter and on leaving the field;
 * commas and spaces separate values. `MultiSelectField` shows checkboxes instead.
 */
const props = defineProps<{
  id: string
  label: string
  /** Marks the label: the field must have a value. */
  required?: boolean
  options?: Option[]
  help?: string
  /** A link after the help, to read more. */
  helpLink?: { href: string; text: string }
  error?: string
  /** Instead of "Add…" or "Select…", e.g. "Required". */
  placeholder?: string
}>()
const model = defineModel<string[]>({ required: true })

const isTyped = computed(() => !props.options)
const typed = ref('')

const chosen = computed(() =>
  model.value.map(
    (value): Option => props.options?.find((o) => o.value === value) ?? { value, label: value }
  )
)
function choose(options: Option[]) {
  model.value = options.map(({ value }) => value)
}

function add(text: string) {
  typed.value = ''
  const values = text.split(/[\s,]+/).filter(Boolean)
  if (values.length) model.value = [...new Set([...model.value, ...values])]
}

/** The component blurs on Escape, which must not add the text. */
function onEscape(event: KeyboardEvent) {
  typed.value = ''
  // Escape closes the list, not the drawer around it.
  event.stopPropagation()
}
</script>

<template>
  <FieldFrame
    :id="id"
    v-slot="{ describedBy }"
    :label="label"
    :required="required"
    :filled="model.length > 0"
    :help="help"
    :help-link="helpLink"
    :error="error"
  >
    <div
      :class="{ typed: isTyped }"
      @keydown.esc="onEscape"
    >
      <Multiselect
        :id="id"
        :model-value="chosen"
        :options="options ?? []"
        :custom-label="(option: Option) => option.label"
        track-by="value"
        multiple
        :taggable="isTyped"
        tag-placeholder=""
        :close-on-select="false"
        :show-labels="false"
        :show-no-options="!isTyped"
        :show-no-results="!isTyped"
        :max-height="240"
        :placeholder="
          placeholder ?? (isTyped ? $t('app.multiselect.add') : $t('app.multiselect.select'))
        "
        :aria-describedby="describedBy"
        :aria-invalid="error ? 'true' : undefined"
        @update:model-value="choose"
        @search-change="typed = isTyped ? $event : ''"
        @tag="add"
        @close="add(typed)"
      >
        <template #tag="{ option, remove }">
          <span
            class="multiselect__tag"
            @mousedown.prevent
          >
            <span>{{ option.label }}</span>
            <button
              type="button"
              class="multiselect__tag-icon"
              :aria-label="$t('app.multiselect.remove', { value: option.label })"
              @mousedown.prevent="remove(option)"
              @keydown.enter.prevent="remove(option)"
            ></button>
          </span>
        </template>
        <template #noResult>{{ $t('app.multiselect.no_matches') }}</template>
        <template #noOptions>{{ $t('app.multiselect.no_options') }}</template>
        <template
          v-if="isTyped"
          #option="{ option }"
          >{{ $t('app.multiselect.add_value', { value: option.label }) }}</template
        >
      </Multiselect>
    </div>
  </FieldFrame>
</template>

<style scoped lang="scss" src="@/features/app/components/multiselect/field.scss"></style>
<style scoped>
/* The remove button of a tag looks as the icon of the component does. */
:deep(button.multiselect__tag-icon) {
  border: 0;
  padding: 0;
  background: none;
}
/* Nothing to choose from: no list to open. */
.typed :deep(.multiselect__select) {
  display: none;
}
.typed :deep(.multiselect__content-wrapper:not(:has(.multiselect__element))) {
  border: 0;
}
</style>
