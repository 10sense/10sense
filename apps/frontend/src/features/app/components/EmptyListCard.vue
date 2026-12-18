<template>
  <v-card
    elevation="0"
    class="empty-list-card rounded d-flex flex-column align-center justify-center text-center pa-8"
  >
    <slot />
  </v-card>
</template>

<style scoped>
.empty-list-card {
  border: 3px dashed rgba(var(--v-border-color), var(--v-border-opacity));
}
</style>
