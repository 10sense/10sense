<script setup lang="ts">
import DeniedNotice from '@/features/app/components/DeniedNotice.vue'
import { useLoadFailed } from '@/features/app/composables/useLoadState'

/**
 * Headline numbers. A value that is not there yet is a placeholder while
 * loading, else "–"; so is every value when they did not load, as one from
 * before may no longer be true.
 */
const { failed = undefined, denied = false } = defineProps<{
  stats: { label: string; value?: string; note?: string }[]
  loading?: boolean
  /** The numbers did not load; by default, whether the tab's load failed. */
  failed?: boolean
  /** The firewall refused the numbers: that in place of them. */
  denied?: boolean
}>()
const hasFailed = useLoadFailed(() => failed)
</script>

<template>
  <DeniedNotice v-if="denied" />
  <v-row
    v-else
    tag="dl"
    :gap="16"
    class="mb-3"
    :aria-busy="loading || undefined"
  >
    <v-col
      v-for="stat in stats"
      :key="stat.label"
      cols="6"
      sm="4"
      md="3"
      xl="2"
      class="border rounded pa-4"
    >
      <dt class="text-body-small font-weight-regular text-medium-emphasis">{{ stat.label }}</dt>
      <!-- A line for the number and one for its note. A bone has a margin of 4
           on every side and its own background; `ma-n4` and `color` take both away. -->
      <dd
        v-if="stat.value === undefined && loading && !hasFailed"
        class="d-flex flex-column ga-3 py-1 mb-0"
        aria-hidden="true"
      >
        <v-skeleton-loader
          type="heading"
          color="transparent"
          width="85%"
          class="ma-n4"
        />
        <v-skeleton-loader
          type="text"
          color="transparent"
          width="65%"
          class="ma-n4"
        />
      </dd>
      <template v-else>
        <dd
          class="text-headline-small font-weight-semibold mb-0"
          :class="{ reloading: loading && !hasFailed }"
        >
          {{ hasFailed ? '–' : (stat.value ?? '–') }}
        </dd>
        <dd
          v-if="stat.note && !hasFailed"
          class="text-body-small text-medium-emphasis mb-0"
          :class="{ reloading: loading }"
        >
          {{ stat.note }}
        </dd>
      </template>
    </v-col>
  </v-row>
</template>
