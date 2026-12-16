<script setup lang="ts">
import { useDefaults } from 'vuetify'

/**
 * Tier 1: the section's pages, the drawer beside the rail. The shell opens and
 * closes it (the top bar's menu button) and says when it is in mobile mode: then
 * it lies over the page, with a scrim, and closes on navigation. Its look is the
 * `SectionDrawer` defaults.
 */
defineProps<{ label: string; mobile: boolean }>()
const open = defineModel<boolean>({ required: true })

useDefaults()
</script>

<template>
  <v-navigation-drawer
    v-model="open"
    :mobile="mobile"
    tag="nav"
    :aria-label="label"
  >
    <slot />
  </v-navigation-drawer>
</template>
