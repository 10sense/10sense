<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useMessage } from '@/lib/useMessage'
import { mdiContentCopy } from '@mdi/js'
import { useCopy } from '../composables/useCopy'
import CopiedBadge from './CopiedBadge.vue'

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
const text = useTemplateRef<HTMLElement>('text')
const { result, copies, copy } = useCopy()
const copyShown = () => copy(props.content ?? text.value?.textContent?.trim() ?? '')
</script>

<template>
  <button
    type="button"
    class="copyable"
    :class="{ block }"
    :title="$t('app.clipboard.copy')"
    @click="copyShown"
  >
    <span
      ref="text"
      class="text"
      ><slot
    /></span>
    <!--
      The icon hangs after the text, out of the flow, so it never makes the text
      wrap; the badge stands over it.
    -->
    <span class="slot"
      ><span
        class="icon"
        :class="{ hidden: result }"
        ><v-icon
          :icon="mdiContentCopy"
          aria-hidden="true"
        /><span class="d-sr-only">{{ $t('app.clipboard.copy') }}</span></span
      ><CopiedBadge
        v-if="result"
        :key="copies"
        :result="result"
    /></span>
  </button>
  <span
    class="d-sr-only"
    role="status"
    >{{ result ? render(result.message) : '' }}</span
  >
</template>

<style scoped>
.copyable {
  position: relative;
  display: inline-block;
  padding: 0;
  border: 0;
  color: inherit;
  font: inherit;
  text-align: start;
  background: none;
  cursor: pointer;
}
.slot {
  position: absolute;
  top: 50%;
  left: 100%;
  margin-left: 0.25rem;
  font-size: 0.75rem;
  line-height: 1;
  transform: translateY(-50%);
}
.icon {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  opacity: 0;
}
.copyable:hover .icon,
.copyable:focus-visible .icon {
  opacity: 1;
}
.copyable .icon.hidden {
  opacity: 0;
}
.block {
  display: flex;
  align-items: center;
  width: 100%;
}
.block .text {
  flex: 1;
  min-width: 0;
}
.block .slot {
  position: relative;
  top: auto;
  left: auto;
  transform: none;
}
.block .copied-badge {
  left: auto;
  right: 0;
}
/* Nothing hovers on a touch screen. */
@media (hover: none) {
  .icon:not(.hidden) {
    opacity: 1;
  }
}
</style>
