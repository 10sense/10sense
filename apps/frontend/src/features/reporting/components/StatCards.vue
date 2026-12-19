<script setup lang="ts">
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
      class="border rounded pa-4"
    >
      <dt class="text-body-small font-weight-regular text-medium-emphasis">{{ stat.label }}</dt>
      <dd
        v-if="stat.value === undefined && loading"
        class="text-headline-small mb-0"
        aria-hidden="true"
      >
        <v-skeleton-loader
          :width="60"
          type="text"
        />
      </dd>
      <template v-else>
        <dd
          class="text-headline-small font-weight-semibold mb-0"
          :class="{ 'opacity-50': loading }"
        >
          {{ stat.value ?? '–' }}
        </dd>
        <dd
          v-if="stat.note"
          class="text-body-small text-medium-emphasis mb-0"
          :class="{ 'opacity-50': loading }"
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
