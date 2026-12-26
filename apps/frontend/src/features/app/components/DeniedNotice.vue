<script setup lang="ts">
import { computed } from 'vue'
import type { Message } from '@shared/i18n/message'
import { deniedCause } from '@/lib/apiErrors'
import { useMessage } from '@/lib/useMessage'
import StateNotice from './StateNotice.vue'

/**
 * That the firewall refused to give what would be here, as the user or the API
 * key lacks the privilege for it. No Retry: asking again gives the same answer.
 * Any other failed load is a toast (`useLoadFailure`).
 */
const { error = null } = defineProps<{
  /** The failed load's message, which also says what was refused; without it, only why. */
  error?: Message[] | null
}>()

const { render } = useMessage()
const message = computed(() => render(error ?? deniedCause()))
</script>

<template>
  <StateNotice
    state="error"
    :message="message"
  />
</template>
