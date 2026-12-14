<script setup lang="ts">
import { useId } from 'vue'
import type { NavGroupDef } from '../nav'
import NavItem from './NavItem.vue'

defineProps<{ group: NavGroupDef }>()
const headingId = useId()
</script>

<template>
  <div>
    <h2
      v-if="group.heading"
      :id="headingId"
      class="nav-heading"
    >
      {{ group.heading }}
    </h2>
    <ul
      class="list-unstyled mb-0"
      :aria-labelledby="group.heading ? headingId : undefined"
    >
      <NavItem
        v-for="item in group.items"
        :key="item.label"
        :item="item"
      />
    </ul>
  </div>
</template>

<style scoped>
.nav-heading {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--bs-secondary-color);
  margin: 0.25rem 0.5rem;
}
</style>
