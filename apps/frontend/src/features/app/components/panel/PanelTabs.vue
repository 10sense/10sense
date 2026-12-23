<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import type { PanelTabDef } from '../../nav'
import { useAccess } from '../../composables/useAccess'
import { isPathUnder } from '../../sections'

/** Tabs between a page's sub-views, those the user can open. Each tab is a route link. */
const props = defineProps<{ label: string; tabs: PanelTabDef[] }>()
const route = useRoute()
const access = useAccess()
const visible = computed(() => props.tabs.filter(({ to }) => access.opensTab(to)))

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
    class="panel-tabs mb-5"
  >
    <!-- Selection is ours (`active`), not the router's: its own would mark a tab's
         parent too, and none on a record under a tab. -->
    <v-tabs
      :model-value="active"
      show-arrows
    >
      <v-tab
        v-for="tab in visible"
        :key="tab.to"
        :value="tab.to"
        :to="tab.to"
        :aria-current="active === tab.to ? 'page' : null"
      >
        {{ tab.label }}
      </v-tab>
    </v-tabs>
  </nav>
</template>

<style scoped>
/* CSS kept, as asked in review: a width belongs here, not in a prop. No wider
   than the row it is in (a flex item would take its tabs' width): the tabs
   scroll instead of widening the page. */
.panel-tabs {
  max-width: 100%;
}
</style>
