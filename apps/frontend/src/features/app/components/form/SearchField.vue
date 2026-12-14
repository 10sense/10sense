<script setup lang="ts">
import { BFormInput } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons'

/** Search input of a view. It only holds the text; the view does the searching. */
defineProps<{
  /** What is searched, as the placeholder and accessible name; "Search" by default. */
  label?: string
}>()
const model = defineModel<string>({ required: true })
</script>

<template>
  <div class="search-field">
    <FontAwesomeIcon
      :icon="faMagnifyingGlass"
      class="search-field-icon text-body-secondary"
      aria-hidden="true"
    />
    <BFormInput
      v-model="model"
      class="search-field-input"
      type="search"
      size="sm"
      :placeholder="label ?? $t('common.search')"
      :aria-label="label ?? $t('common.search')"
      autocomplete="off"
      spellcheck="false"
    />
  </div>
</template>

<style scoped>
.search-field {
  position: relative;
}
.search-field-icon {
  position: absolute;
  top: 50%;
  left: 0.5rem;
  transform: translateY(-50%);
  font-size: 0.875rem;
  /* A click on it goes to the input. */
  pointer-events: none;
}
.search-field-input {
  padding-left: 1.875rem;
}
</style>
