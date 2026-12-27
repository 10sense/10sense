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
      <!-- Each bone is inline and one em high, so it sits in the line of text it stands for
           and the card keeps its height when the text comes. A text that is there stays
           while it loads again, dimmed. -->
      <dd
        class="text-headline-small font-weight-semibold mb-0"
        :class="{ reloading: loading && stat.value !== undefined }"
      >
        <v-skeleton-loader
          color="transparent"
          width="85%"
          height="1em"
          :loading="loading && stat.value === undefined"
          class="d-inline-flex"
        >
          {{ stat.value ?? '–' }}
        </v-skeleton-loader>
      </dd>
      <dd
        v-if="stat.note || (loading && 'note' in stat)"
        class="text-body-small text-medium-emphasis mb-0"
        :class="{ reloading: loading && stat.note !== undefined }"
      >
        <v-skeleton-loader
          color="transparent"
          width="65%"
          height="1em"
          :loading="loading && stat.note === undefined"
          class="d-inline-flex"
        >
          {{ stat.note }}
        </v-skeleton-loader>
      </dd>
    </v-col>
  </v-row>
</template>
