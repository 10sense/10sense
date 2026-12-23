<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useDefaults } from 'vuetify'
import { useAccess } from '../../composables/useAccess'
import { sectionForPath, sectionKey, sections } from '../../sections'
import AppLogo from './AppLogo.vue'

/**
 * Tier 0: the sections, as a Material 3 navigation rail (Vuetify's "Navigation
 * rail" example): a rail drawer of navigation buttons, the second group at its foot.
 * It stays at every width and runs the full height, beside the top bar, with the
 * logo at its head. A section without a page the user can open is left out. Its look and place are the `NavRail` defaults.
 */
useDefaults()

const route = useRoute()
const activeId = computed(() => sectionForPath(route.path)?.id)
const { opens } = useAccess()
const visible = computed(() => sections.filter((s) => opens(`/${s.id}`)))
const top = computed(() => visible.value.filter((s) => s.position === 'top'))
const bottom = computed(() => visible.value.filter((s) => s.position === 'bottom'))
</script>

<template>
  <v-navigation-drawer
    tag="nav"
    :aria-label="$t('app.nav.label')"
  >
    <!-- The logo's symbol only (styles below). -->
    <template #prepend>
      <div class="rail-logo mx-auto my-2">
        <AppLogo />
      </div>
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

<style scoped>
/* The logo is one SVG: the symbol (a square at its start) and the wordmark. A
   square box crops it to the symbol: the logo is drawn at the box's height and
   the wordmark overflows, hidden. Vuetify has no fixed-size utility. */
.rail-logo {
  width: 2rem;
  height: 2rem;
  overflow: hidden;
}
.rail-logo > svg {
  display: block;
  height: 100%;
  width: auto;
}
</style>
