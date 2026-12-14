<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faArrowUpRightFromSquare } from '@fortawesome/free-solid-svg-icons'
import type { NavItemDef } from '../nav'
import { isPathUnder } from '../sections'

const props = defineProps<{ item: NavItemDef }>()
const route = useRoute()

// Active on the target and every path below it (sub-views, create/edit).
const active = computed(() => !!props.item.to && isPathUnder(route.path, props.item.to))
</script>

<template>
  <li>
    <RouterLink
      v-if="item.to"
      :to="item.to"
      class="nav-entry"
      :class="{ active }"
      :aria-current="active ? 'page' : undefined"
    >
      <FontAwesomeIcon
        v-if="item.icon"
        :icon="item.icon"
        fixed-width
        aria-hidden="true"
      />
      <span>{{ item.label }}</span>
    </RouterLink>
    <a
      v-else-if="item.href"
      :href="item.href"
      class="nav-entry"
      target="_blank"
      rel="noopener noreferrer"
    >
      <FontAwesomeIcon
        v-if="item.icon"
        :icon="item.icon"
        fixed-width
        aria-hidden="true"
      />
      <span>{{ item.label }}</span>
      <FontAwesomeIcon
        :icon="faArrowUpRightFromSquare"
        class="ms-auto small text-body-secondary"
        aria-hidden="true"
      />
      <span class="visually-hidden">{{ $t('app.nav.external') }}</span>
    </a>
    <span
      v-else
      class="nav-entry disabled"
      aria-disabled="true"
      :title="$t('app.nav.unavailable_title')"
    >
      <FontAwesomeIcon
        v-if="item.icon"
        :icon="item.icon"
        fixed-width
        aria-hidden="true"
      />
      <span>{{ item.label }}</span>
      <span class="visually-hidden">{{ $t('app.nav.unavailable') }}</span>
    </span>
  </li>
</template>

<style scoped>
.nav-entry {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.4rem 0.5rem;
  border-radius: var(--bs-border-radius);
  color: var(--bs-body-color);
  text-decoration: none;
}
a.nav-entry:hover {
  background: var(--bs-secondary-bg);
}
.nav-entry.active {
  background: var(--bs-secondary-bg);
  color: var(--bs-primary);
  font-weight: 600;
}
.nav-entry.disabled {
  color: var(--bs-secondary-color);
  opacity: 0.65;
  cursor: not-allowed;
}
.nav-entry:focus-visible {
  outline: 2px solid var(--bs-primary);
  outline-offset: 1px;
}
</style>
