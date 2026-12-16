<!--
  Frame around destructive operations: an h2 and danger buttons. On a page
  it goes below the Save button, in a drawer last in the body.
-->
<template>


  <v-card  class="danger-zone border border-error border-opacity-25"
    append-icon="mdi-account">
    <!-- FIXME icon does not display   - change it to exclamation mark triangle -->
      <slot />
  </v-card>

</template>

<style scoped>
.danger-zone {
  background: rgba(var(--v-theme-error), 0.06);
}
</style>
