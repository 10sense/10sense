<script setup lang="ts">
/**
 * Applies one source from anywhere inside the app shell, e.g. "Update now" on
 * a tab; the slot is the label. The page's pending-changes button shows how it
 * went.
 */
import { useReconfigure } from './context'
import type { SourceId } from '@/features/app/stores/reconfigureStore'

const props = defineProps<{ source: SourceId }>()

const reconfigure = useReconfigure()
</script>

<template>
  <v-btn
    :loading="reconfigure.phase(props.source) === 'applying'"
    :disabled="reconfigure.phase(props.source) === 'applying'"
    @click="reconfigure.apply(props.source)"
  >
    <slot>{{ $t('app.pending.apply') }}</slot>
  </v-btn>
</template>
