<script setup lang="ts">
import { ref, useTemplateRef, type ComponentPublicInstance } from 'vue'
import { onClickOutside, useTimeoutFn } from '@vueuse/core'
import { BButton, BPopover } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faInfo } from '@fortawesome/free-solid-svg-icons'

/**
 * (i) button next to a field label. Its help shows in a popover on hover
 * (after 250 ms), keyboard focus or tap. The text also stays in the DOM, hidden, under `id`,
 * so the field can point to it with aria-describedby.
 */
defineOptions({ inheritAttrs: false })
defineProps<{
  id: string
  /** The field's label, to name the button. */
  label: string
  text: string
  /** A link after the text, to read more. */
  link?: { href: string; text: string }
}>()

const open = ref(false)
const button = useTemplateRef<ComponentPublicInstance>('button')

// Closing waits a moment, so the pointer can move from the icon into the popover.
const { start: closeSoon, stop: keepOpen } = useTimeoutFn(
  () => {
    open.value = false
  },
  150,
  { immediate: false }
)

// Hover opens after a moment, so a pointer passing over the icon doesn't flash it.
const { start: openSoon, stop: stayClosed } = useTimeoutFn(
  () => {
    open.value = true
  },
  350,
  { immediate: false }
)

function show() {
  keepOpen()
  stayClosed()
  open.value = true
}

function hover() {
  keepOpen()
  if (!open.value) openSoon()
}

function leave() {
  stayClosed()
  closeSoon()
}

function hide() {
  keepOpen()
  stayClosed()
  open.value = false
}

// Touch has no hover: a tap fires `click`, which only opens or closes.
let touch = false
let wasOpen = false

function onPointerDown(event: PointerEvent) {
  touch = event.pointerType === 'touch'
  wasOpen = open.value
}

function onClick() {
  if (touch && wasOpen) hide()
  else show()
  touch = false
}

// Safari doesn't focus buttons on tap, so blur alone wouldn't close it.
onClickOutside(button, hide, { ignore: ['.help-popover'] })

// Escape closes the popover first, not the drawer around it.
function onEscape(event: KeyboardEvent) {
  if (!open.value) return
  event.stopPropagation()
  hide()
}
</script>

<template>
  <BPopover
    v-model="open"
    manual
    lazy
    placement="top"
    body-class="help-popover"
  >
    <template #target>
      <BButton
        ref="button"
        variant="link"
        class="help-tip"
        v-bind="$attrs"
        :aria-label="$t('app.help.label', { label })"
        :aria-expanded="open"
        @pointerenter="$event.pointerType !== 'touch' && hover()"
        @pointerleave="$event.pointerType !== 'touch' && leave()"
        @pointerdown="onPointerDown"
        @click="onClick"
        @focus="show"
        @blur="closeSoon()"
        @keydown.esc="onEscape"
      >
        <span class="help-tip-icon">
          <FontAwesomeIcon
            :icon="faInfo"
            aria-hidden="true"
          />
        </span>
      </BButton>
    </template>
    <div
      @pointerenter="keepOpen"
      @pointerleave="$event.pointerType !== 'touch' && closeSoon()"
    >
      {{ text }}
      <div
        v-if="link"
        class="mt-1"
      >
        <a
          :href="link.href"
          target="_blank"
          rel="noopener noreferrer"
          >{{ link.text }}</a
        >
      </div>
    </div>
  </BPopover>
  <span
    :id="id"
    class="visually-hidden"
    >{{ text }}</span
  >
</template>

<style scoped>
.help-tip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  /* Tap target; the drawn circle is smaller. */
  width: 1.5rem;
  height: 1.5rem;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--bs-primary);
}
.help-tip:focus-visible {
  outline: 2px solid var(--bs-primary);
}
.help-tip-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1rem;
  height: 1rem;
  border: 1px solid currentColor;
  border-radius: 50%;
  font-size: 0.55rem;
}
</style>

<style>
.help-popover {
  /* Help text may list one option per line. */
  white-space: pre-line;
}
.popover:has(.help-popover) {
  --bs-popover-bg: var(--bs-tertiary-bg);
  --bs-popover-max-width: 20rem;
  box-shadow: var(--bs-box-shadow);
}
</style>
