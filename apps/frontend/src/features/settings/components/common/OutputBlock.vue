<script setup lang="ts">
import { computed, onBeforeUpdate, onMounted, onUpdated, useTemplateRef } from 'vue'

/**
 * Preformatted text from the firewall (command output, a log, a diff), shown
 * as text only. It scrolls in both directions, so it is a focusable region
 * with a name: the keyboard can scroll it.
 *
 * `follow` keeps the end of a growing log in view, unless the reader has
 * scrolled up.
 */
const props = withDefaults(
  defineProps<{
    label: string
    text: string
    follow?: boolean
    /** Breaks long lines instead of scrolling sideways. */
    wrap?: boolean
    /**
     * Classes for a line, e.g. a diff's background colours. Global ones: the
     * caller's scoped styles do not apply here. Colour must not be the only
     * marker, so the text itself has to say what the line is (a diff's "+").
     */
    lineClass?: (line: string) => string | undefined
  }>(),
  { follow: false, wrap: false, lineClass: undefined }
)

const block = useTemplateRef<HTMLElement>('block')
const lines = computed(() => props.text.split('\n'))

function atEnd(el: HTMLElement): boolean {
  // scrollTop can be a fraction of a pixel short of the end (zoomed display).
  return el.scrollHeight - el.scrollTop - el.clientHeight < 2
}

function scrollToEnd() {
  if (block.value) block.value.scrollTop = block.value.scrollHeight
}

onMounted(() => {
  if (props.follow) scrollToEnd()
})

// Measured before the new text makes the block longer.
let wasAtEnd = false
onBeforeUpdate(() => {
  wasAtEnd = block.value !== null && atEnd(block.value)
})
onUpdated(() => {
  if (props.follow && wasAtEnd) scrollToEnd()
})
</script>

<template>
  <!-- A <pre> may not have a name without a role. Whitespace in it is text. -->
  <pre
    ref="block"
    class="output-block text-body-small bg-surface-light border rounded pa-2 mb-3"
    :class="{ 'output-wrap': wrap }"
    role="region"
    tabindex="0"
    :aria-label="label"
  ><span v-if="lineClass" class="output-lines"><span v-for="(line, i) in lines" :key="i" class="output-line" :class="lineClass(line)">{{ line + '\n' }}</span></span><template v-else>{{ text }}</template></pre>
</template>

<style scoped>
/* CSS kept: a scrolling `<pre>` whose element the component scrolls (a `v-sheet` would hide it), and FirmwareJobPanel styles `.output-block`. */
.output-block {
  max-height: 16rem;
  overflow: auto;
  white-space: pre;
}
.output-wrap {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
/* As wide as the longest line, so that a line's background spans it. */
.output-lines {
  display: inline-block;
  min-width: 100%;
}
.output-line {
  display: block;
}
</style>
