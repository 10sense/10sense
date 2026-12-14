<script setup lang="ts">
import type { NavGroupDef } from '../nav'
import NavGroup from './NavGroup.vue'

/** Tier 1 content for sections that navigate: grouped items. */
defineProps<{
  label: string
  groups: NavGroupDef[]
}>()
</script>

<template>
  <div class="d-flex flex-column h-100">
    <nav :aria-label="label">
      <NavGroup
        v-for="(group, i) in groups"
        :key="group.heading ?? i"
        :group="group"
        :class="{ 'border-top pt-2 mt-2': i > 0 }"
      />
    </nav>
  </div>
</template>
