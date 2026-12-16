<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useDefaults } from 'vuetify'
import { sectionForPath, sectionKey, sections } from '../sections'

/**
 * Tier 0: the sections, as a Material 3 navigation rail (Vuetify's "Navigation
 * rail" example): a rail drawer of navigation buttons, the second group at its foot.
 * It stays at every width. Its look is the `NavRail` defaults.
 */
useDefaults()

const route = useRoute()
const activeId = computed(() => sectionForPath(route.path)?.id)
const top = sections.filter((s) => s.position === 'top')
const bottom = sections.filter((s) => s.position === 'bottom')
</script>

<template>
  <v-navigation-drawer
    tag="nav"
    :aria-label="$t('app.nav.label')"
  >
    <v-navigation-btn
      v-for="section in top"
      :key="section.id"
      :to="`/${section.id}`"
      :active="section.id === activeId"
      :aria-current="section.id === activeId ? 'page' : null"
      :icon="section.icon"
      :text="$t(sectionKey(section.id, 'label'))"
    />
    <template #append>
      <v-navigation-btn
        v-for="section in bottom"
        :key="section.id"
        :to="`/${section.id}`"
        :active="section.id === activeId"
        :aria-current="section.id === activeId ? 'page' : null"
        :icon="section.icon"
        :text="$t(sectionKey(section.id, 'label'))"
      />
    </template>
  </v-navigation-drawer>
</template>
