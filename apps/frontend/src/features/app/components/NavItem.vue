<script setup lang="ts">
import { computed, h } from 'vue'
import { useRoute } from 'vue-router'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { mdiOpenInNew } from '@mdi/js'
import type { NavItemDef } from '../nav'
import { isPathUnder } from '../sections'

const props = defineProps<{ item: NavItemDef }>()
const route = useRoute()

// Active on the target and every path below it (sub-views, create/edit):
// not RouterLink's own matching.
const active = computed(() => !!props.item.to && isPathUnder(route.path, props.item.to))

// Prototype only: Font Awesome icons as components, until the icon codemod gives MDI paths.
const icon = computed(() => {
  const definition = props.item.icon
  return definition ? () => h(FontAwesomeIcon, { icon: definition, fixedWidth: true }) : undefined
})
</script>

<!-- Vuetify draws a link item as `<a role="link">` straight in `role="list"`: the
     wrapper keeps the list's items list items. Other items are list items already. -->
<template>
  <div
    v-if="item.to"
    role="listitem"
  >
    <v-list-item
      :to="item.to"
      :active="active"
      :aria-current="active ? 'page' : undefined"
      :prepend-icon="icon"
      :title="item.label"
    />
  </div>
  <div
    v-else-if="item.href"
    role="listitem"
  >
    <v-list-item
      :href="item.href"
      target="_blank"
      rel="noopener noreferrer"
      :prepend-icon="icon"
      :append-icon="mdiOpenInNew"
    >
      <template #title>
        {{ item.label }}<span class="d-sr-only">{{ $t('app.nav.external') }}</span>
      </template>
    </v-list-item>
  </div>
  <v-list-item
    v-else
    disabled
    aria-disabled="true"
    :prepend-icon="icon"
  >
    <template #title>
      <span :title="$t('app.nav.unavailable_title')">{{ item.label }}</span
      ><span class="d-sr-only">{{ $t('app.nav.unavailable') }}</span>
    </template>
  </v-list-item>
</template>
