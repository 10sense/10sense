<script setup lang="ts">
import { vBTooltip } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { sectionKey, type Section } from '../sections'

defineProps<{ section: Section; active: boolean }>()
</script>

<template>
  <li>
    <RouterLink
      v-b-tooltip.right.hover.focus="$t(sectionKey(section.id, 'label'))"
      :to="`/${section.id}`"
      class="rail-link"
      :class="{ active }"
      :aria-current="active ? 'page' : undefined"
    >
      <FontAwesomeIcon
        :icon="section.icon"
        fixed-width
        aria-hidden="true"
      />
      <span class="visually-hidden">{{ $t(sectionKey(section.id, 'label')) }}</span>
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
  border-radius: var(--bs-border-radius);
  color: var(--bs-secondary-color);
  font-size: 1.1rem;
}
.rail-link:hover {
  color: var(--bs-body-color);
  background: var(--bs-secondary-bg);
}
/* Active: background block plus a left bar, not colour alone. */
.rail-link.active {
  color: var(--bs-primary);
  background: var(--bs-secondary-bg);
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
  outline: 2px solid var(--bs-primary);
  outline-offset: 2px;
}
</style>
