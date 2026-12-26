<script setup lang="ts">
import { useTemplateRef } from 'vue'

/**
 * Text that is a button but reads as the text around it. The icon of what a
 * click does shows on hover and keyboard focus, and always on a touch screen.
 *
 * With `block` it takes the width of its container, for a slot that fills it
 * (`MiddleTruncate`): the icon then stays inside.
 */
defineProps<{
  icon: string
  /** What a click does, for screen readers. */
  action?: string
  block?: boolean
  /** Something else stands in the icon's place (the `over` slot). */
  iconHidden?: boolean
}>()
defineSlots<{ default(): unknown; over?(): unknown }>()

const text = useTemplateRef<HTMLElement>('text')
defineExpose({
  /** The text of the slot. */
  shownText: () => text.value?.textContent?.trim() ?? '',
})
</script>

<template>
  <v-btn
    variant="plain"
    :ripple="false"
    class="hover-icon-label text-none"
    :class="{ block }"
  >
    <span
      ref="text"
      class="text"
      ><slot
    /></span>
    <!--
      The icon hangs after the text, out of the flow, so it never makes the text
      wrap; what replaces it stands over it.
    -->
    <span class="slot"
      ><span
        class="icon"
        :class="{ hidden: iconHidden }"
        ><v-icon
          :icon="icon"
          aria-hidden="true"
        /><span
          v-if="action"
          class="d-sr-only"
          >{{ action }}</span
        ></span
      ><slot name="over"
    /></span>
  </v-btn>
</template>

<style scoped>
/* A v-btn dressed as the text around it: no button size, padding, type or fade. */
.hover-icon-label {
  display: inline-block;
  min-width: 0;
  height: auto;
  padding: 0;
  font: inherit;
  letter-spacing: inherit;
  text-align: start;
  white-space: inherit;
  /* v-btn clips its content, and the icon hangs outside the text. */
  overflow: visible;
  opacity: 1;
}
.hover-icon-label :deep(.v-btn__content) {
  display: inline;
  white-space: inherit;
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
.hover-icon-label:hover .icon,
.hover-icon-label:focus-visible .icon {
  opacity: 1;
}
.hover-icon-label .icon.hidden {
  opacity: 0;
}
.block {
  display: flex;
  align-items: center;
  width: 100%;
}
.block :deep(.v-btn__content) {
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
/* Nothing hovers on a touch screen. */
@media (hover: none) {
  .icon:not(.hidden) {
    opacity: 1;
  }
}
</style>
