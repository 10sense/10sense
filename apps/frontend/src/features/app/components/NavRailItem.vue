<script setup lang="ts">
import { sectionKey, type Section } from '../sections'

defineProps<{ section: Section; active: boolean }>()
</script>

<template>
  <li>
    <RouterLink
      :to="`/${section.id}`"
      class="rail-link"
      :class="{ active }"
      :aria-current="active ? 'page' : undefined"
    >
      <v-icon
        :icon="section.icon"
        aria-hidden="true"
      />
      <span class="d-sr-only">{{ $t(sectionKey(section.id, 'label')) }}</span>
      <!-- For the eye only: the link has its name, which the tooltip would repeat as
           a description. The directive form leaves an empty role="tooltip" in the
           page for every link, all with one id. -->
      <v-tooltip
        activator="parent"
        location="end"
        :text="$t(sectionKey(section.id, 'label'))"
        :activator-props="{ 'aria-describedby': undefined }"
        aria-hidden="true"
      />
    </RouterLink>
  </li>
</template>

<style scoped>
.rail-link {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 4px;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 1.1rem;
}
.rail-link:hover {
  color: rgb(var(--v-theme-on-surface));
  background: rgba(var(--v-theme-on-surface), 0.08);
}
/* Active: background block plus a left bar, not colour alone. */
.rail-link.active {
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.rail-link.active::before {
  content: '';
  position: absolute;
  left: -0.5rem;
  top: 0.4rem;
  bottom: 0.4rem;
  width: 3px;
  border-radius: 2px;
  background: currentColor;
}
.rail-link:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
</style>
