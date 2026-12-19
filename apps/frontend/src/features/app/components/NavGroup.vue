<script setup lang="ts">
import { useId } from 'vue'
import type { NavGroupDef } from '../nav'
import NavItem from './NavItem.vue'

defineProps<{ group: NavGroupDef }>()
const headingId = useId()
</script>

<!-- The heading stays outside the list: a list holds list items only. Outside it,
     the heading gets none of its inset: `px-4` starts it where the items' icons do
     (the list's and the item's padding). -->
<template>
  <div class="nav-group">
    <v-list-subheader
      v-if="group.heading"
      :id="headingId"
      tag="h2"
      class="text-uppercase px-4 py-0"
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
