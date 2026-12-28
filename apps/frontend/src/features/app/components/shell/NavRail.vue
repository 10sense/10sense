<script setup lang="ts">
import { computed } from 'vue'
import { useDefaults } from 'vuetify'
import { useSectionNav } from '../../composables/useSectionNav'
import { useShellStore } from '../../stores/shellStore'
import AppLogo from './AppLogo.vue'
import SectionButton from './SectionButton.vue'

/**
 * Tier 0: the sections, as a Material 3 navigation rail (Vuetify's "Navigation
 * rail" example): a rail drawer of navigation buttons, the second group at its foot.
 * It runs the full height, beside the top bar, with the logo at its head; small
 * screens have the `NavBar` instead. A section without a page the user can open is
 * left out. Its look and place are the `NavRail` defaults.
 */
const emit = defineEmits<{ choose: [event: MouseEvent, link: string] }>()

useDefaults()

const shell = useShellStore()
const { visible, linkTo } = useSectionNav()
const top = computed(() => visible.value.filter((s) => s.position === 'top'))
const bottom = computed(() => visible.value.filter((s) => s.position === 'bottom'))
</script>

<template>
  <v-navigation-drawer
    tag="nav"
    :color="shell.colors?.panel"
    :aria-label="$t('app.nav.label')"
  >
    <!-- The logo's symbol only (styles below), on the axis of the buttons' icons (48px). -->
    <template #prepend>
      <div class="rail-logo ms-8 my-2">
        <AppLogo />
      </div>
    </template>
    <SectionButton
      v-for="section in top"
      :key="section.id"
      :section="section"
      @click="emit('choose', $event, linkTo(section))"
    />
    <template #append>
      <SectionButton
        v-for="section in bottom"
        :key="section.id"
        :section="section"
        @click="emit('choose', $event, linkTo(section))"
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
