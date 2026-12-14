<!--
  Frame around destructive operations: an h2 and danger buttons. On a page
  it goes below the Save button, in a drawer last in the body.
-->
<template>
  <section class="card card-body mb-3 border-danger bg-danger bg-opacity-10">
    <slot />
  </section>
</template>

<style scoped>
:slotted(h2) {
  color: var(--bs-danger-text-emphasis);
}
</style>
