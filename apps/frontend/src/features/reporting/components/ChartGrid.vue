<template>
  <div class="charts mb-3">
    <slot />
  </div>
</template>

<style scoped>
/* CSS kept: an auto-fit grid has no Vuetify equivalent (`v-col` breakpoints would need a
   wrapper per chart at every call site, and the columns follow the width of the container,
   not of the window). */
.charts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(26rem, 100%), 1fr));
  gap: 1rem;
  align-items: start;
}
</style>
