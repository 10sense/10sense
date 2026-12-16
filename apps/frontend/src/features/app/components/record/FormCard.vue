<script setup lang="ts">
/** A card of a form's fields, under a heading but for the first. */
defineProps<{ title?: string }>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <div class="form-card">
    <h3
      v-if="title"
      class="text-title-small mb-2"
    >
      {{ title }}
    </h3>
    <v-card>
      <v-card-item>
        <slot />
      </v-card-item>
    </v-card>
  </div>
</template>
