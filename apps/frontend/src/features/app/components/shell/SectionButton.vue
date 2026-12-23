<script setup lang="ts">
import { useSectionNav } from '../../composables/useSectionNav'
import { sectionKey, type Section } from '../../sections'

/** A section's button in the rail and the bottom bar. */
defineProps<{ section: Section }>()

const { activeId, linkTo } = useSectionNav()
</script>

<template>
  <v-navigation-btn
    :to="linkTo(section)"
    :active="section.id === activeId"
    :aria-current="section.id === activeId ? 'page' : null"
    :icon="section.icon"
    :text="$t(sectionKey(section.id, 'label'))"
  />
</template>
