<script setup lang="ts">
import type { Message } from '@shared/i18n/message'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'

/**
 * Headline numbers. A value that is not there yet is a placeholder while
 * loading, else "–".
 */
const { error = null } = defineProps<{
  stats: { label: string; value?: string; note?: string }[]
  loading?: boolean
  /** Why the numbers did not load: in place of them. */
  error?: Message[] | null
}>()
</script>

<template>
  <LoadErrorNotice
    v-if="error"
    :error="error"
  />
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
        v-if="stat.value === undefined && loading"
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
          :class="{ reloading: loading }"
        >
          {{ stat.value ?? '–' }}
        </dd>
        <dd
          v-if="stat.note"
          class="text-body-small text-medium-emphasis mb-0"
          :class="{ reloading: loading }"
        >
          {{ stat.note }}
        </dd>
      </template>
    </v-col>
  </v-row>
</template>
