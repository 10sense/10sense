<script setup lang="ts">
import { mdiMagnify } from '@mdi/js'

/** Search input of a view. It only holds the text; the view does the searching. */
defineProps<{
  /** What is searched, as the placeholder and accessible name; "Search" by default. */
  label?: string
}>()
const model = defineModel<string>({ required: true })
</script>

<template>
  <v-text-field
    v-model="model"
    class="search-field"
    type="search"
    :prepend-inner-icon="mdiMagnify"
    :placeholder="label ?? $t('common.search')"
    :aria-label="label ?? $t('common.search')"
    autocomplete="off"
    spellcheck="false"
    hide-details
  />
</template>

<style scoped>
.search-field {
  max-width: 24rem;
}
</style>
