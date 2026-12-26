<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import type { Message } from '@shared/i18n/message'
import { useMessage } from '@/lib/useMessage'
import { loadFailuresExplained, useLoadFailure } from '../composables/useLoadFailure'
import StateNotice from './StateNotice.vue'

/**
 * Why what a page, a drawer or a list shows could not load, where it would
 * be, with a Retry button when it can be loaded again. What was loaded before
 * stays under it. Loads again by itself once the firewall answers after an
 * outage. Nothing without an `error`, nor while the app shell explains why
 * loads fail (`loadFailuresExplained`), where Retry could not succeed. Keep it
 * mounted while the `error` comes and goes: Retry leaves the focus on it.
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

/** From the first error on, the notice stays, empty without one: it holds the focus after Retry. */
const hasFailed = ref(false)
watchEffect(() => {
  if (props.error) hasFailed.value = true
})
const notice = computed(() =>
  props.error && !loadFailuresExplained.value
    ? { state: 'error' as const, message: render(props.error) }
    : {}
)
</script>

<template>
  <StateNotice
    v-if="hasFailed"
    v-bind="{ ...notice, ...(retry ? { onRetry: retry } : {}) }"
  />
</template>
