<script setup lang="ts">
import { useId } from 'vue'
import type { NavGroupDef } from '../nav'
import NavItem from './NavItem.vue'

defineProps<{ group: NavGroupDef }>()
const headingId = useId()
</script>

<!-- The heading stays outside the list: a list holds list items only. -->
<template>
  <div class="nav-group">
    <v-list-subheader
      v-if="group.heading"
      :id="headingId"
      tag="h2"
      >{{ group.heading }}</v-list-subheader
    >
    <v-list :aria-labelledby="group.heading ? headingId : undefined">
      <NavItem
        v-for="item in group.items"
        :key="item.label"
        :item="item"
      />
    </v-list>
  </div>
</template>

<style scoped>
/* Outside the list (an h2 can't be in it), the heading gets none of its inset:
   it starts where the items' icons do (the list's and the item's padding). */
.nav-group > .v-list-subheader {
  padding-inline: 16px;
}
</style>
