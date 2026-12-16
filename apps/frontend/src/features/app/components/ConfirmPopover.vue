<script setup lang="ts">
import { nextTick, ref, useId, useTemplateRef, type ComponentPublicInstance } from 'vue'
import { unrefElement } from '@vueuse/core'
import { mdiClose } from '@mdi/js'

/**
 * Confirmation anchored to the button that asks for it (replaces
 * window.confirm). The trigger goes in the `target` slot and receives the
 * attributes it needs (`triggerAttrs`, with the click that opens it). Emits
 * `confirm` on Proceed only.
 *
 * A v-menu holding a dialog: Escape and a click outside close it, and the focus
 * goes back to the trigger (Vuetify's overlay). Closed, its content is inert at
 * once, so a click on it while it fades out does nothing.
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

function onOpened() {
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
  open.value = false
  restoreFocus()
}

function proceed() {
  if (!open.value) return
  close()
  // After the focus has moved, so that a handler can move it on.
  emit('confirm')
}
</script>

<template>
  <v-menu
    :id="id"
    v-model="open"
    :location="placement"
    :close-on-content-click="false"
    @after-enter="onOpened"
  >
    <template #activator="{ props: activator }">
      <slot
        name="target"
        :trigger-attrs="{ ...activator, 'aria-haspopup': 'dialog' as const }"
      />
    </template>
    <v-card
      role="dialog"
      :aria-labelledby="titleId"
      :aria-describedby="messageId"
      max-width="384"
      class="confirm-popover pa-3"
      tabindex="-1"
    >
      <div class="d-flex align-start justify-space-between ga-3 mb-1">
        <strong :id="titleId">{{ title }}</strong>
        <v-btn
          variant="text"
          size="small"
          :icon="mdiClose"
          :aria-label="$t('common.close')"
          @click="close"
        />
      </div>
      <p
        :id="messageId"
        class="mb-3"
      >
        {{ message }}
      </p>
      <div class="d-flex justify-end ga-2">
        <v-btn
          ref="cancelButton"
          variant="text"
          size="small"
          @click="close"
        >
          {{ $t('common.cancel') }}
        </v-btn>
        <v-btn
          color="error"
          variant="flat"
          size="small"
          @click="proceed"
        >
          {{ confirmLabel ?? $t('common.proceed') }}
        </v-btn>
      </div>
    </v-card>
  </v-menu>
</template>
