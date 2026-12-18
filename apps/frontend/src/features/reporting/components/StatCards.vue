<script setup lang="ts">
/** Headline numbers. A value that is not there yet is a placeholder while loading, else "–". */
defineProps<{
  stats: { label: string; value?: string; note?: string }[]
  loading?: boolean
}>()
</script>

<template>
  <v-row
    tag="dl"
    class="mb-3"
    :aria-busy="loading || undefined"
  >
    <v-col
      v-for="stat in stats"
      :key="stat.label"
      tag="div"
      cols="6"
      sm
    >
      <v-sheet
        class="border rounded pa-4 h-100"
        color="transparent"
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
      </v-sheet>
    </v-col>
  </v-row>
</template>
