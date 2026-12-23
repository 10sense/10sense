<script setup lang="ts">
import { mdiContentCopy } from '@mdi/js'
import { useMessage } from '@/lib/useMessage'
import { useCopy } from '../composables/useCopy'
import CopiedBadge from './CopiedBadge.vue'

/**
 * An icon button that copies `content`, with a "Copied" badge over it
 * afterwards. With content in its slot it is a text button with the icon
 * before the text, which then names it. Other attributes (`size`, `class`, …)
 * go to the v-btn. For text that is itself the button, see `CopyableLabel`.
 */
defineOptions({ inheritAttrs: false })
const props = defineProps<{
  content: string
  /** The content is a PNG image, as base64. */
  image?: boolean
  /** Names an icon button; defaults to "Copy to clipboard". */
  label?: string
}>()
defineSlots<{ default?(): unknown }>()

const { render } = useMessage()
const { result, copies, copy } = useCopy()
</script>

<template>
  <span class="clipboard-copy-button position-relative d-inline-flex">
    <v-btn
      :icon="$slots.default ? undefined : mdiContentCopy"
      :prepend-icon="$slots.default ? mdiContentCopy : undefined"
      variant="text"
      :aria-label="$slots.default ? undefined : (label ?? $t('app.clipboard.copy'))"
      v-bind="$attrs"
      @click="copy(props.content, props.image)"
    >
      <slot />
    </v-btn>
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
