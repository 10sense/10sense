<script setup lang="ts">
import SectionNav from '@/features/app/components/SectionNav.vue'
import type { NavGroupDef } from '@/features/app/nav'

/** Tier 1 of a mocked section. */
defineProps<{ label: string; groups: NavGroupDef[] }>()
</script>

<template>
  <SectionNav
    :label="label"
    :groups="groups"
  >
  </SectionNav>
</template>
