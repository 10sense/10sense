<!--
  Frame around destructive operations: an h2 and danger buttons. On a page
  it goes below the Save button, in a drawer last in the body.
-->
<template>
  <section class="danger-zone border border-error border-opacity-100 rounded pa-4 mb-3">
    <slot />
  </section>
</template>

<style scoped>
.danger-zone {
  background: rgba(var(--v-theme-error), 0.06);
}
:slotted(h2) {
  color: rgb(var(--v-theme-error));
}
</style>
