<script setup lang="ts">
import { computed } from 'vue'
import { useDefaults, useDisplay } from 'vuetify'
import { mdiDotsHorizontal } from '@mdi/js'
import { divideForBar, useSectionNav } from '../../composables/useSectionNav'
import { sectionKey } from '../../sections'
import SectionButton from './SectionButton.vue'

/**
 * Tier 0 on small screens, in place of the rail: a Material 3 navigation bar with
 * the sections that have a place in it, and the others in a menu under More. Its
 * look is the `NavBar` defaults.
 */
const emit = defineEmits<{ choose: [event: MouseEvent | KeyboardEvent, link: string] }>()

useDefaults()

const { visible, activeId, linkTo } = useSectionNav()
const divided = computed(() => divideForBar(visible.value))
// Five labels side by side run into each other: only the current one's shows.
const { width } = useDisplay()
const narrow = computed(() => width.value < 360)
const moreActive = computed(() => divided.value.more.some((s) => s.id === activeId.value))
</script>

<template>
  <v-bottom-navigation
    tag="nav"
    :aria-label="$t('app.nav.label')"
    :mode="narrow ? 'shift' : undefined"
  >
    <SectionButton
      v-for="section in divided.bar"
      :key="section.id"
      :section="section"
      @click="emit('choose', $event, linkTo(section))"
    />
    <v-menu
      v-if="divided.more.length > 0"
      location="top end"
    >
      <template #activator="{ props: activator }">
        <!-- Not the current page itself, which Vuetify would say of an active button. -->
        <v-navigation-btn
          v-bind="activator"
          :active="moreActive"
          :aria-current="null"
          :icon="mdiDotsHorizontal"
          :text="$t('app.nav.more')"
        />
      </template>
      <v-list
        role="menu"
        :aria-label="$t('app.nav.more_label')"
      >
        <!-- High enough for a finger. Not a `NavBar` default: v-bottom-navigation passes none on. -->
        <v-list-item
          v-for="section in divided.more"
          :key="section.id"
          role="menuitem"
          min-height="48"
          :to="linkTo(section)"
          :active="section.id === activeId"
          :aria-current="section.id === activeId ? 'page' : undefined"
          :prepend-icon="section.icon"
          :title="$t(sectionKey(section.id, 'label'))"
          @click="emit('choose', $event, linkTo(section))"
        />
      </v-list>
    </v-menu>
  </v-bottom-navigation>
</template>
