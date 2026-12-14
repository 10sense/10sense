<script setup lang="ts">
import { computed } from 'vue'
import { BTh } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faSort, faSortDown, faSortUp } from '@fortawesome/free-solid-svg-icons'

/** A column heading that sorts the table when clicked. */
const props = defineProps<{ sorted: false | 'asc' | 'desc' }>()
const emit = defineEmits<{ sort: [] }>()
defineSlots<{ default(): unknown }>()

const icon = computed(() =>
  props.sorted === 'asc' ? faSortUp : props.sorted === 'desc' ? faSortDown : faSort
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
      <FontAwesomeIcon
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
