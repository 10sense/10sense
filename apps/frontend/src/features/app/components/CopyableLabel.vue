<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useMessage } from '@/lib/useMessage'
import { mdiContentCopy } from '@mdi/js'
import { useCopy } from '../composables/useCopy'
import CopiedBadge from './CopiedBadge.vue'
import HoverIconLabel from './HoverIconLabel.vue'

/**
 * Text that is copied to the clipboard when it is clicked or touched. A
 * clipboard icon shows on hover, and a "Copied" badge in its place afterwards.
 * What is copied is `content`, or else the text of the slot.
 *
 * With `block` it takes the width of its container, for a slot that fills it
 * (`MiddleTruncate`): the icon and badge then stay inside.
 */
const props = defineProps<{
  /** What to copy, when it is not the text shown (e.g. a timestamp shown as "5 minutes ago"). */
  content?: string
  block?: boolean
}>()
defineSlots<{ default(): unknown }>()

const { render } = useMessage()
const label = useTemplateRef<InstanceType<typeof HoverIconLabel>>('label')
const { result, copies, copy } = useCopy()
const copyShown = () => copy(props.content ?? label.value?.shownText() ?? '')
</script>

<template>
  <HoverIconLabel
    ref="label"
    class="copyable"
    :icon="mdiContentCopy"
    :action="$t('app.clipboard.copy')"
    :block="block"
    :icon-hidden="!!result"
    @click="copyShown"
  >
    <slot />
    <template #over>
      <CopiedBadge
        v-if="result"
        :key="copies"
        :class="{ 'at-end': block }"
        :result="result"
      />
    </template>
  </HoverIconLabel>
  <span
    class="d-sr-only"
    role="status"
    >{{ result ? render(result.message) : '' }}</span
  >
</template>

<style scoped>
/* CSS kept: moves the badge's own position, to stay inside a full-width label. */
.copied-badge.at-end {
  left: auto;
  right: 0;
}
</style>
