<template>
  <div class="charts mb-3">
    <slot />
  </div>
</template>

<style scoped>
.charts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(26rem, 100%), 1fr));
  gap: 1rem;
  align-items: start;
}
</style>
