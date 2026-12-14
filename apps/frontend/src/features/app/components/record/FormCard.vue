<script setup lang="ts">
/** A card of a form's fields, under a heading but for the first. */
defineProps<{ title?: string }>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <section class="card card-body mb-3">
    <h2
      v-if="title"
      class="fs-6 fw-semibold mb-3"
    >
      {{ title }}
    </h2>
    <slot />
  </section>
</template>
