<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BCollapse, BFormInput } from 'bootstrap-vue-next'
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
    <!-- Not a BButton: its `btn` classes clash with those of a select. -->
    <!-- Its name is the label and the selection. -->
    <button
      :id="`${id}-toggle`"
      ref="button"
      type="button"
      class="form-select text-start"
      :class="{ 'is-invalid': invalid }"
      :disabled="disabled"
      :aria-expanded="isOpen"
      :aria-controls="`${id}-options`"
      :aria-labelledby="`${labelledby} ${id}-selection`"
      :aria-describedby="describedby"
      :aria-invalid="invalid ? 'true' : undefined"
      @click="toggle"
    >
      <span :id="`${id}-selection`">{{ summary }}</span>
    </button>
    <BCollapse
      :id="`${id}-options`"
      :model-value="isOpen"
      no-animation
    >
      <!--
        Not BCollapse's `lazy`: bootstrap-vue-next 0.43.7 then shows the content from a transition
        hook, so it never shows where transitions are stubbed, as in specs.
      -->
      <div
        v-if="isOpen"
        class="border rounded mt-1 p-2"
      >
        <label
          :for="`${id}-filter`"
          class="visually-hidden"
          >{{ $t('app.multi_select.filter') }}</label
        >
        <!-- Enter would submit the form around the field. -->
        <BFormInput
          :id="`${id}-filter`"
          v-model="query"
          type="search"
          size="sm"
          autocomplete="off"
          spellcheck="false"
          :placeholder="$t('app.multi_select.filter')"
          @keydown.enter.prevent
        />
        <p
          class="small text-body-secondary mt-1 mb-0"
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
    </BCollapse>
  </div>
</template>

<style scoped>
.multi-select-scroll {
  max-height: 16rem;
  overflow-y: auto;
  /* Room for the focus ring of the checkboxes, which the box would cut off. */
  padding: 0.25rem;
}
</style>
