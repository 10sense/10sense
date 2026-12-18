<script setup lang="ts">
import { mdiContentCopy } from '@mdi/js'
import { useMessage } from '@/lib/useMessage'
import { useCopy } from '../composables/useCopy'
import CopiedBadge from './CopiedBadge.vue'

/**
 * An icon button that copies `content`, with a "Copied" badge over it
 * afterwards. Other attributes (`size`, `class`, …) go to the v-btn. For text
 * that is itself the button, see `CopyableLabel`.
 */
defineOptions({ inheritAttrs: false })
const props = defineProps<{
  content: string
  /** Names the button; defaults to "Copy to clipboard". */
  label?: string
}>()

const { render } = useMessage()
const { result, copies, copy } = useCopy()
</script>

<template>
  <span class="clipboard-copy-button position-relative d-inline-flex">
    <v-btn
      :icon="mdiContentCopy"
      variant="text"
      :aria-label="label ?? $t('app.clipboard.copy')"
      v-bind="$attrs"
      @click="copy(props.content)"
    />
    <CopiedBadge
      v-if="result"
      :key="copies"
      :result="result"
    />
    <span
      class="d-sr-only"
      role="status"
      >{{ result ? render(result.message) : '' }}</span
    >
  </span>
</template>

<style scoped>
/* Ends with the button, as it may be at the edge of a field. */
.clipboard-copy-button .copied-badge {
  left: auto;
  right: 0;
}
</style>
