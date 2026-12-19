<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

/**
 * A row header's text as the link to the row's detail view (`ListTable`'s
 * `to` slot prop), styled as plain text: the whole row is the click target,
 * the link serves keyboard and screen-reader users. Without `to`, plain text.
 * A record that can be on or off says so by `enabled`: its name in bold when
 * on; when off, plain (its table fades the row, `rowEnabled`), and "(disabled)"
 * to screen readers. A link has a colour of its own, not its row's: `faded`
 * fades it with a row that its table fades for another reason (`rowClass`).
 */
// Not given is neither on nor off: without the default, Vue makes a missing boolean false.
withDefaults(defineProps<{ to?: RouteLocationRaw; enabled?: boolean; faded?: boolean }>(), {
  enabled: undefined,
})
defineSlots<{ default(): unknown }>()
</script>

<template>
  <RouterLink
    v-if="to"
    :to="to"
    class="text-decoration-none"
    :class="[
      faded || enabled === false ? 'text-medium-emphasis' : 'text-high-emphasis',
      { 'font-weight-bold': enabled === true },
    ]"
  >
    <slot />
  </RouterLink>
  <span
    v-else
    :class="{ 'font-weight-bold': enabled === true }"
    ><slot
  /></span>
  <span
    v-if="enabled === false"
    class="d-sr-only"
  >
    {{ $t('app.table.disabled') }}</span
  >
</template>
