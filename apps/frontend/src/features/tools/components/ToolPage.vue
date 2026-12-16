<script setup lang="ts">
import type { Message } from '@shared/i18n/message'
import { useMessage } from '@/lib/useMessage'

/**
 * Frame of a diagnostic tool page: the heading (omitted when `embedded`, the
 * host page has its own) and a live region announcing `errors`. The default
 * slot holds the page content.
 */
defineProps<{
  title: string
  embedded?: boolean
  /** Page-level failures (load, list); empty or null entries are skipped. */
  errors?: (Message[] | null | undefined)[]
}>()
const { render } = useMessage()
</script>

<template>
  <div>
    <h1
      v-if="!embedded"
      class="text-title-large mb-3"
    >
      {{ title }}
    </h1>

    <template
      v-for="(message, index) in errors"
      :key="index"
    >
      <v-alert
        :model-value="!!message"
        color="error"
        class="mb-3"
      >
        {{ render(message) }}
      </v-alert>
    </template>

    <slot />
  </div>
</template>
