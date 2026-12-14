<script setup lang="ts">
import { nextTick, ref, useId, useTemplateRef, type ComponentPublicInstance } from 'vue'
import { unrefElement } from '@vueuse/core'
import { BButton, BPopover, type BvTriggerableEvent } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'

/**
 * Confirmation anchored to the button that asks for it (replaces
 * window.confirm). The trigger goes in the `target` slot and receives the
 * attributes it needs (`triggerAttrs`). Emits `confirm` on Proceed only.
 */
withDefaults(
  defineProps<{
    title: string
    message: string
    /** The proceed button; defaults to "Proceed". */
    confirmLabel?: string
    placement?: 'top' | 'bottom' | 'left' | 'right'
  }>(),
  { confirmLabel: undefined, placement: 'bottom' }
)
const emit = defineEmits<{ confirm: [] }>()

const open = ref(false)
const id = useId()
const titleId = `${id}-title`
const messageId = `${id}-message`
const cancelButton = useTemplateRef<ComponentPublicInstance>('cancelButton')
/**
 * BPopover stays on screen, and clickable, for 300 ms after it is closed: by us,
 * or by itself on a click outside or on the trigger.
 */
let answered = false
/** It has faded in. */
let shown = false

function onShow() {
  answered = false
  shown = false
}

function onHide(event: BvTriggerableEvent) {
  answered = true
  // BPopover closes itself on Escape, before the key reaches the page (a drawer around it).
  if (event.trigger === 'esc') restoreFocus()
}

function onShown() {
  shown = true
  void nextTick(() => unrefElement(cancelButton)?.focus())
}

/** To the trigger or, if that is gone or disabled, to the page's main content. */
function restoreFocus() {
  const trigger = document.querySelector<HTMLElement>(`[aria-controls="${id}"]`)
  trigger?.focus()
  if (!trigger || document.activeElement !== trigger) {
    document.querySelector<HTMLElement>('main')?.focus()
  }
}

function close() {
  answered = true
  open.value = false
  restoreFocus()
}

/**
 * BPopover also fades out, without `hide`, while its trigger is scrolled out of
 * view. Bootstrap's `show` class then goes.
 */
function isFadingOut() {
  return shown && !document.getElementById(id)?.classList.contains('show')
}

function proceed() {
  if (answered || isFadingOut()) return
  close()
  // After the focus has moved, so that a handler can move it on.
  emit('confirm')
}
</script>

<template>
  <!-- bootstrap-vue-next 1.5.0 bug: BPopover hard-codes role="tooltip" after its
       attributes (BPopover.vue:16-19), so a `role` passed to it has no effect.
       This popover holds buttons and should be a dialog, as the trigger's
       aria-haspopup says. -->
  <BPopover
    :id="id"
    v-model="open"
    click
    lazy
    :placement="placement"
    body-class="confirm-popover p-3"
    :aria-labelledby="titleId"
    :aria-describedby="messageId"
    @show="onShow"
    @hide="onHide"
    @shown="onShown"
  >
    <template #target>
      <slot
        name="target"
        :trigger-attrs="{
          'aria-expanded': open,
          'aria-controls': id,
          'aria-haspopup': 'dialog' as const,
        }"
      />
    </template>
    <div class="d-flex align-items-start justify-content-between gap-3 mb-1">
      <strong :id="titleId">{{ title }}</strong>
      <BButton
        variant="link"
        size="sm"
        class="text-reset p-0"
        :aria-label="$t('common.close')"
        @click="close"
      >
        <FontAwesomeIcon
          :icon="faXmark"
          aria-hidden="true"
        />
      </BButton>
    </div>
    <p
      :id="messageId"
      class="mb-3"
    >
      {{ message }}
    </p>
    <div class="d-flex justify-content-end gap-2">
      <BButton
        ref="cancelButton"
        variant="link"
        size="sm"
        class="text-reset text-decoration-none"
        @click="close"
      >
        {{ $t('common.cancel') }}
      </BButton>
      <BButton
        variant="danger"
        size="sm"
        @click="proceed"
      >
        {{ confirmLabel ?? $t('common.proceed') }}
      </BButton>
    </div>
  </BPopover>
</template>

<style>
.popover:has(.confirm-popover) {
  max-width: 24rem;
}
</style>
