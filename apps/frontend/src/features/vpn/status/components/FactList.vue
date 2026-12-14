<script setup lang="ts">
/** The facts of a status entry: two columns, `FactItem`s inside. */
defineSlots<{ default(): unknown }>()
</script>

<template>
  <dl class="facts mb-0">
    <slot />
  </dl>
</template>

<style scoped>
.facts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem 1rem;
}
</style>
