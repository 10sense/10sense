<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiMenuDown, mdiMenuUp } from '@mdi/js'
import { formatList } from '@/lib/format'
import type { Option } from '@shared/zod/common.dto'
import CheckboxOptions from './CheckboxOptions.vue'

/**
 * The many options of a `MultiSelectField`, closed at first: a button that looks
 * like a select and shows what is selected, and under it, once open, a text
 * filter and the checkboxes in a box that scrolls. They are not in the DOM while
 * closed.
 *
 * Escape closes the list and goes back to the button, also from the filter. It
 * leaves the drawer around the field open; the next one closes that.
 */
const props = defineProps<{
  /** The field's id. The button has the id `<id>-toggle`, for `focusField` and specs. */
  id: string
  options: Option[]
  /** Id of the element with the field's label. */
  labelledby: string
  describedby?: string
  invalid?: boolean
  disabled?: boolean
}>()
const model = defineModel<string[]>({ required: true })

/** The button names the selected options up to this number, and counts more. */
const MAX_NAMED = 3

const { t } = useTranslation()
const button = useTemplateRef('button')

const opened = ref(false)
const isOpen = computed(() => opened.value && !props.disabled)
/** What was selected on opening is listed first, so that a click moves nothing. */
const openedWith = ref<string[]>([])
const query = ref('')

function toggle() {
  if (!opened.value) {
    openedWith.value = [...model.value]
    query.value = ''
  }
  opened.value = !opened.value
}

function onEscape(event: KeyboardEvent) {
  if (!isOpen.value) return
  // Not for the drawer, nor for the filter to clear itself.
  event.stopPropagation()
  event.preventDefault()
  // First, as closing removes what has the focus.
  button.value?.focus()
  opened.value = false
}

/** With the selected values that the firewall does not offer (any more). */
const allOptions = computed(() => {
  const known = new Set(props.options.map((option) => option.value))
  const unknown = new Set(
    [...openedWith.value, ...model.value].filter((value) => !known.has(value))
  )
  return [...props.options, ...[...unknown].map((value) => ({ value, label: value }))]
})

const summary = computed(() => {
  const selected = allOptions.value.filter((option) => model.value.includes(option.value))
  if (selected.length === 0) return t('app.multi_select.none')
  // Disabled, it cannot be opened to see them.
  if (selected.length <= MAX_NAMED || props.disabled) {
    return formatList(selected.map((option) => option.label))
  }
  return t('app.multi_select.selected', { count: selected.length })
})

const needle = computed(() => query.value.trim().toLowerCase())
const matches = computed(() =>
  allOptions.value.filter((option) => option.label.toLowerCase().includes(needle.value))
)
const isFirst = (option: Option) => openedWith.value.includes(option.value)
const firstMatches = computed(() => matches.value.filter(isFirst))
const otherMatches = computed(() => matches.value.filter((option) => !isFirst(option)))
const lineAfter = computed(() =>
  otherMatches.value.length > 0 ? firstMatches.value.slice(-1)[0]?.value : undefined
)
</script>

<template>
  <div @keydown.esc="onEscape">
    <!-- Not a v-btn: it looks like the other fields. Its name is the label and the selection. -->
    <button
      :id="`${id}-toggle`"
      ref="button"
      type="button"
      class="disclosure-toggle d-flex align-center w-100 text-start"
      :class="{ 'border-error': invalid }"
      :disabled="disabled"
      :aria-expanded="isOpen"
      :aria-controls="`${id}-options`"
      :aria-labelledby="`${labelledby} ${id}-selection`"
      :aria-describedby="describedby"
      :aria-invalid="invalid ? 'true' : undefined"
      @click="toggle"
    >
      <span
        :id="`${id}-selection`"
        class="flex-grow-1"
        >{{ summary }}</span
      >
      <v-icon
        :icon="isOpen ? mdiMenuUp : mdiMenuDown"
        aria-hidden="true"
      />
    </button>
    <div :id="`${id}-options`">
      <div
        v-if="isOpen"
        class="border rounded mt-1 pa-2"
      >
        <label
          :for="`${id}-filter`"
          class="d-sr-only"
          >{{ $t('app.multi_select.filter') }}</label
        >
        <!-- Enter would submit the form around the field. -->
        <v-text-field
          :id="`${id}-filter`"
          v-model="query"
          type="search"
          autocomplete="off"
          spellcheck="false"
          :placeholder="$t('app.multi_select.filter')"
          hide-details
          @keydown.enter.prevent
        />
        <p
          class="text-body-small text-medium-emphasis mt-1 mb-0"
          role="status"
        >
          {{ needle ? $t('app.multi_select.matches', { count: matches.length }) : '' }}
        </p>
        <CheckboxOptions
          v-model="model"
          class="multi-select-scroll mt-2"
          :options="[...firstMatches, ...otherMatches]"
          :invalid="invalid"
          :line-after="lineAfter"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.disclosure-toggle {
  /* As a filled, compact field (VField): tinted, a line under it, square below. */
  min-height: 40px;
  padding: 0 0.5rem 0 1rem;
  border: 0;
  border-bottom: thin solid rgba(var(--v-theme-on-surface), var(--v-field-border-opacity, 0.38));
  border-radius: 4px 4px 0 0 !important;
  background: rgba(var(--v-theme-on-surface), 0.04);
  color: rgb(var(--v-theme-on-surface));
}
.disclosure-toggle:hover:not(:disabled) {
  background: rgba(var(--v-theme-on-surface), 0.08);
  border-bottom-color: rgb(var(--v-theme-on-surface));
}
.disclosure-toggle:focus-visible {
  outline: none;
  border-bottom: 2px solid rgb(var(--v-theme-primary));
}
.disclosure-toggle.border-error {
  border-bottom-color: rgb(var(--v-theme-error));
}
.disclosure-toggle:disabled {
  opacity: var(--v-disabled-opacity);
}
.multi-select-scroll {
  max-height: 16rem;
  overflow-y: auto;
  /* Room for the focus ring of the checkboxes, which the box would cut off. */
  padding: 0.25rem;
}
</style>
