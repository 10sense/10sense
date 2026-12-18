<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { useTimeoutFn } from '@vueuse/core'
import { copyText, type CopyResult } from '@/lib/clipboard'
import { useMessage } from '@/lib/useMessage'
import { mdiContentCopy } from '@mdi/js'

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

/** How long (ms) the badge shows, fading in for the first 500 ms and out at the end. */
const SHOWN = 2000

const { render } = useMessage()
const text = useTemplateRef<HTMLElement>('text')
const result = ref<CopyResult | null>(null)
/** Changes with each copy, so that the fade starts over. */
const copies = ref(0)
const { start } = useTimeoutFn(() => (result.value = null), SHOWN, { immediate: false })

async function copy() {
  copies.value++
  result.value = await copyText(props.content ?? text.value?.textContent?.trim() ?? '')
  start()
}
</script>

<template>
  <button
    type="button"
    class="copyable"
    :class="{ block }"
    :title="$t('app.clipboard.copy')"
    @click="copy"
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
      ><span
        v-if="result"
        :key="copies"
        class="copied-badge rounded px-2 py-1 text-label-small font-weight-bold fades"
        :class="result.copied ? 'bg-success' : 'bg-error'"
        :style="{ animationDuration: `${SHOWN}ms` }"
        aria-hidden="true"
        >{{
          result.copied ? $t('app.clipboard.copied_short') : $t('app.clipboard.failed_short')
        }}</span
      ></span
    >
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
.copied-badge {
  position: absolute;
  top: 50%;
  left: 0;
  z-index: 1;
  transform: translateY(-50%);
  white-space: nowrap;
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
.fades {
  animation: fade-in-out linear forwards;
}
/* In over 500 ms of the 2 s; out over the last 800 ms. */
@keyframes fade-in-out {
  0% {
    opacity: 0;
  }
  25%,
  60% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
</style>
