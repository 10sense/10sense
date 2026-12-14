<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

/**
 * A row header's text as the link to the row's detail view (`ListTable`'s
 * `to` slot prop), styled as plain text: the whole row is the click target,
 * the link serves keyboard and screen-reader users. Without `to`, plain text.
 */
defineProps<{ to?: RouteLocationRaw }>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <RouterLink
    v-if="to"
    :to="to"
    class="row-link"
  >
    <slot />
  </RouterLink>
  <span v-else><slot /></span>
</template>
