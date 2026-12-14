<script setup lang="ts">
import { BPlaceholder } from 'bootstrap-vue-next'

/** Headline numbers. A value that is not there yet is a placeholder while loading, else "–". */
defineProps<{
  stats: { label: string; value?: string; note?: string }[]
  loading?: boolean
}>()
</script>

<template>
  <dl
    class="stats mb-3"
    :aria-busy="loading || undefined"
  >
    <div
      v-for="stat in stats"
      :key="stat.label"
      class="card card-body"
    >
      <dt class="small fw-normal text-body-secondary">{{ stat.label }}</dt>
      <dd
        v-if="stat.value === undefined && loading"
        class="fs-4 mb-0"
        aria-hidden="true"
      >
        <BPlaceholder
          animation="glow"
          :width="60"
        />
      </dd>
      <template v-else>
        <dd
          class="fs-4 fw-semibold mb-0"
          :class="{ reloading: loading }"
        >
          {{ stat.value ?? '–' }}
        </dd>
        <dd
          v-if="stat.note"
          class="small text-body-secondary mb-0"
          :class="{ reloading: loading }"
        >
          {{ stat.note }}
        </dd>
      </template>
    </div>
  </dl>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
  gap: 1rem;
}
</style>
