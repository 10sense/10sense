<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useDefaults } from 'vuetify'
import { sectionForPath, sectionKey, sections } from '../sections'
import AppLogo from './AppLogo.vue'

/**
 * Tier 0: the sections, as a Material 3 navigation rail (Vuetify's "Navigation
 * rail" example): a rail drawer of navigation buttons, the second group at its foot.
 * It stays at every width and runs the full height, beside the top bar, with the
 * logo at its head. Its look and place are the `NavRail` defaults.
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
    <!-- The logo's symbol only: the logo is the symbol (a square at its start) and
         the wordmark. A square box as tall as the logo crops it: the logo is drawn
         at the box's height and its width overflows, hidden. Centred on the bar. -->
    <template #prepend>
      <v-sheet
        :width="32"
        :height="32"
        color="transparent"
        class="mx-auto my-2 overflow-hidden"
      >
        <AppLogo class="d-block h-100 w-auto" />
      </v-sheet>
    </template>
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
