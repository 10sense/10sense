<script setup lang="ts">
import { BAlert } from 'bootstrap-vue-next'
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

    <!-- bootstrap-vue-next 1.5.0 bug: BAlert always sets tabindex="0" (an extra tab stop on a non-interactive element). -->
    <template
      v-for="(message, index) in errors"
      :key="index"
    >
      <BAlert
        :model-value="!!message"
        variant="danger"
      >
        {{ render(message) }}
      </BAlert>
    </template>

    <slot />
  </div>
</template>
