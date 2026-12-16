<script setup lang="ts">
/** A card of a form's fields, under a heading but for the first. */
defineProps<{ title?: string }>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <h3 v-if="title" class="mb-2 text-heading-small">
    {{ title }}
  </h3>

  <v-card>
    <slot />
  </v-card>
</template>
