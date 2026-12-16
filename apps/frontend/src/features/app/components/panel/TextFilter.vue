<script setup lang="ts">
import { useId, useTemplateRef } from 'vue'
import FilterGroup from './FilterGroup.vue'
import { mdiClose } from '@mdi/js'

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
      class="d-sr-only"
      >{{ label }}</label
    >
    <v-text-field
      :id="id"
      ref="input"
      v-model="model"
      class="text-filter-input"
      type="search"
      autocomplete="off"
      spellcheck="false"
      hide-details
    >
      <template
        v-if="model"
        #append-inner
      >
        <v-btn
          variant="text"
          size="small"
          :icon="mdiClose"
          :aria-label="$t('app.text_filter.clear')"
          @click="clear"
        />
      </template>
    </v-text-field>
    <p
      class="text-body-small text-medium-emphasis mb-0"
      role="status"
    >
      {{ model && count !== undefined ? $t('app.text_filter.matches', { count }) : '' }}
    </p>
  </FilterGroup>
</template>

<style scoped>
/* Chromium's own clear button cannot be reached with the keyboard. */
.text-filter-input :deep(input::-webkit-search-cancel-button) {
  display: none;
}
</style>
