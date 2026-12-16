<script setup lang="ts">
import type { NavGroupDef } from '../nav'
import NavGroup from './NavGroup.vue'

/**
 * Tier 1 content for sections that navigate: grouped items. The panel around
 * it (`SectionDrawer`) is the navigation landmark.
 */
defineProps<{
  groups: NavGroupDef[]
}>()
</script>

<template>
  <template
    v-for="(group, i) in groups"
    :key="group.heading ?? i"
  >
    <v-divider v-if="i > 0" />
    <NavGroup :group="group" />
  </template>
</template>
