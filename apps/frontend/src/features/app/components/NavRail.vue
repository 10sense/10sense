<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { sectionForPath, sections } from '../sections'
import NavRailItem from './NavRailItem.vue'

const route = useRoute()
const activeId = computed(() => sectionForPath(route.path)?.id)
const top = sections.filter((s) => s.position === 'top')
const bottom = sections.filter((s) => s.position === 'bottom')
</script>

<template>
  <nav
    class="nav-rail d-flex flex-column border-e py-2"
    :aria-label="$t('app.nav.label')"
  >
    <ul class="list-none d-flex flex-column align-center ga-1 mb-0">
      <NavRailItem
        v-for="section in top"
        :key="section.id"
        :section="section"
        :active="section.id === activeId"
      />
    </ul>
    <ul class="list-none d-flex flex-column align-center ga-1 mb-0 mt-auto pt-2 border-t">
      <NavRailItem
        v-for="section in bottom"
        :key="section.id"
        :section="section"
        :active="section.id === activeId"
      />
    </ul>
  </nav>
</template>

<style scoped>
.nav-rail {
  width: var(--shell-rail-w);
  /* The drawer's height: the bottom group sits at the bottom. */
  height: 100%;
  flex-shrink: 0;
  background: rgb(var(--v-theme-surface-light));
}
</style>
