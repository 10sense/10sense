<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { useDefaults } from 'vuetify'
import { mdiPlus } from '@mdi/js'

/**
 * The "Add …" button of a list: below it and its pager, or in its empty state.
 * Its look is the `AddButton` defaults.
 */
defineProps<{ to: RouteLocationRaw }>()
defineSlots<{ default(): unknown }>()
useDefaults()
</script>

<template>
  <v-btn
    :to="to"
    :prepend-icon="mdiPlus"
  >
    <slot />
  </v-btn>
</template>
