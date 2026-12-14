<script setup lang="ts">
import { useId, useTemplateRef } from 'vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import { BButton, BFormInput, BInputGroup } from 'bootstrap-vue-next'
import FilterGroup from './FilterGroup.vue'

/**
 * Filter group that filters a list by a text. With a `count`, it also says how
 * many rows match. The text and the filtered list belong in a store, so that
 * the list, in another region of the shell, can show them.
 */
defineProps<{
  /** Heading of the group. */
  title: string
  /** The field's label, for assistive technology; says what is searched. */
  label: string
  /** Rows that match. */
  count?: number
}>()
const model = defineModel<string>({ required: true })

const id = useId()
const input = useTemplateRef('input')

function clear() {
  model.value = ''
  // The button that had the focus goes.
  input.value?.focus()
}
</script>

<template>
  <FilterGroup :title="title">
    <label
      :for="id"
      class="visually-hidden"
      >{{ label }}</label
    >
    <BInputGroup size="sm">
      <BFormInput
        :id="id"
        ref="input"
        v-model="model"
        class="text-filter-input"
        type="search"
        autocomplete="off"
        spellcheck="false"
      />
      <BButton
        v-if="model"
        variant="outline-secondary"
        :aria-label="$t('app.text_filter.clear')"
        @click="clear"
      >
        <FontAwesomeIcon
          :icon="faXmark"
          aria-hidden="true"
        />
      </BButton>
    </BInputGroup>
    <p
      class="small text-body-secondary mb-0"
      role="status"
    >
      {{ model && count !== undefined ? $t('app.text_filter.matches', { count }) : '' }}
    </p>
  </FilterGroup>
</template>

<style scoped>
/* Chromium's own clear button cannot be reached with the keyboard. */
.text-filter-input::-webkit-search-cancel-button {
  display: none;
}
</style>
