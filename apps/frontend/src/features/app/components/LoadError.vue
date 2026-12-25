<script setup lang="ts">
import type { Message } from '@shared/i18n/message'
import { useMessage } from '@/lib/useMessage'
import { loadFailuresExplained, useLoadFailure } from '../composables/useLoadFailure'
import StateNotice from './StateNotice.vue'

/**
 * Why what a page, a drawer or a list shows could not load, where it would
 * be, with a Retry button when it can be loaded again. What was loaded before
 * stays under it. Loads again by itself once the firewall answers after an
 * outage. Nothing without an `error`, nor while the app shell explains why
 * loads fail (`loadFailuresExplained`), where Retry could not succeed.
 */
const props = defineProps<{
  error: Message[] | null | undefined
  /** Loads again what failed. */
  retry?: () => unknown
}>()

const { render } = useMessage()
useLoadFailure(
  () => props.error,
  () => props.retry?.(),
  { toast: false }
)
</script>

<template>
  <StateNotice
    v-if="error && !loadFailuresExplained"
    state="error"
    :message="render(error)"
    v-bind="retry ? { onRetry: retry } : {}"
  />
</template>
