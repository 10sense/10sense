<script setup lang="ts">
/** A card of a form's fields, under a heading but for the first. */
defineProps<{ title?: string }>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <section class="form-card border rounded pa-4 mb-3">
    <h2
      v-if="title"
      class="text-body-large font-weight-semibold mb-3"
    >
      {{ title }}
    </h2>
    <slot />
  </section>
</template>
