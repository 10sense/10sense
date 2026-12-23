<script setup lang="ts">
import { computed } from 'vue'
import type { NavGroupDef } from '../nav'
import { useAccess } from '../composables/useAccess'
import NavGroup from './NavGroup.vue'

/**
 * Tier 1 content for sections that navigate: grouped items. The panel around
 * it (`SectionDrawer`) is the navigation landmark. Pages the user cannot open are
 * left out, and with them a group that has no other page.
 */
const props = defineProps<{
  groups: NavGroupDef[]
}>()

const { opens } = useAccess()
const visible = computed(() =>
  props.groups.flatMap((group) => {
    const items = group.items.filter((item) => !item.to || opens(item.to))
    if (items.length === group.items.length) return [group]
    return items.some((item) => item.to || item.href) ? [{ ...group, items }] : []
  })
)
</script>

<template>
  <template
    v-for="(group, i) in visible"
    :key="group.heading ?? i"
  >
    <v-divider v-if="i > 0" />
    <NavGroup :group="group" />
  </template>
</template>
