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
    <ul class="panel-tabs list-unstyled d-flex flex-wrap mb-0 p-1 rounded">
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
  background: var(--bs-secondary-bg);
  gap: 0.25rem;
}
.panel-tab {
  display: block;
  text-align: center;
  padding: 0.25rem 0.5rem;
  border-radius: var(--bs-border-radius-sm);
  color: var(--bs-body-color);
  text-decoration: none;
  font-size: 0.875rem;
}
.panel-tab.active {
  background: var(--bs-body-bg);
  color: var(--bs-primary);
  font-weight: 600;
  box-shadow: 0 0 0 1px var(--bs-border-color);
}
.panel-tab:focus-visible {
  outline: 2px solid var(--bs-primary);
  outline-offset: 1px;
}
</style>
