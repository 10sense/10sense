<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import type { PanelTabDef } from '../../nav'
import { isPathUnder } from '../../sections'

/** Segmented switch between a page's sub-views. Each tab is a route link. */
const props = defineProps<{ label: string; tabs: PanelTabDef[] }>()
const route = useRoute()

/**
 * The tab of the view shown: the one whose path holds the route's most
 * closely, so a tab under another (`/gateways/log` under `/gateways`) wins.
 */
const active = computed(() =>
  props.tabs
    .map(({ to }) => to)
    .filter((to) => isPathUnder(route.path, to))
    .reduce<string | undefined>(
      (best, to) => (best && best.length >= to.length ? best : to),
      undefined
    )
)
</script>

<template>
  <nav
    :aria-label="label"
    class="mb-3"
  >
    <ul class="panel-tabs list-none d-flex flex-wrap mb-0 rounded">
      <li
        v-for="tab in tabs"
        :key="tab.to"
        class="flex-fill"
      >
        <RouterLink
          :to="tab.to"
          class="panel-tab"
          :class="{ active: active === tab.to }"
          :aria-current="active === tab.to ? 'page' : undefined"
        >
          {{ tab.label }}
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.panel-tabs {
  /* Here, not as `pa-1`: Vuetify's utilities are in a layer, and `list-none`
     (no layer) would take the start padding away from the first tab. */
  padding: 0.25rem;
  background: rgba(var(--v-theme-on-surface), 0.08);
  gap: 0.25rem;
}
.panel-tab {
  display: block;
  text-align: center;
  padding: 0.25rem 0.5rem;
  border-radius: 2px;
  color: rgb(var(--v-theme-on-surface));
  text-decoration: none;
  font-size: 0.875rem;
}
.panel-tab.active {
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-primary));
  font-weight: 600;
  box-shadow: 0 0 0 1px rgba(var(--v-border-color), var(--v-border-opacity));
}
.panel-tab:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 1px;
}
</style>
