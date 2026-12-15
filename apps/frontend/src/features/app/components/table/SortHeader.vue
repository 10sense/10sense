<script setup lang="ts">
import { computed } from 'vue'
import { BTh } from 'bootstrap-vue-next'
import { mdiSort, mdiSortAscending, mdiSortDescending } from '@mdi/js'

/** A column heading that sorts the table when clicked. */
const props = defineProps<{ sorted: false | 'asc' | 'desc' }>()
const emit = defineEmits<{ sort: [] }>()
defineSlots<{ default(): unknown }>()

const icon = computed(() =>
  props.sorted === 'asc' ? mdiSortAscending : props.sorted === 'desc' ? mdiSortDescending : mdiSort
)
const ariaSort = computed(() =>
  props.sorted === 'asc' ? 'ascending' : props.sorted === 'desc' ? 'descending' : undefined
)
</script>

<template>
  <BTh
    scope="col"
    :aria-sort="ariaSort"
  >
    <button
      type="button"
      class="sort"
      @click="emit('sort')"
    >
      <slot />
      <v-icon
        :icon="icon"
        class="ms-2"
        :class="{ 'opacity-50': !sorted }"
        aria-hidden="true"
      />
    </button>
  </BTh>
</template>

<style scoped>
.sort {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  white-space: nowrap;
}
</style>
