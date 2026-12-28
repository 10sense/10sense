<script setup lang="ts">
import { shallowRef, useId, watch } from 'vue'
import type { Message } from '@shared/i18n/message'
import { useMessage } from '@/lib/useMessage'

/**
 * Why the control it wraps failed, anchored to that control (in place of a
 * toast, which nobody takes back). The control goes in the `target` slot and
 * binds `triggerAttrs`, as with `ConfirmPopover`.
 *
 * It is open while `error` is set and holds no state of that: the owner of the
 * error drops it, as the next try starts or on `dismiss` (the close button,
 * Escape, a click outside). So it cannot outlive what it reports.
 *
 * A v-menu that the control does not open, and that leaves the focus where it
 * is: its text is announced (v-alert's `role="alert"`), and it describes the
 * control while open. It opens by itself, so the browser's Back leaves the page
 * instead of closing it.
 */
const props = withDefaults(
  defineProps<{
    error: Message[] | null
    /** `bottom end` for a control at the end of its row: the popover then grows inwards. */
    placement?: 'top' | 'bottom' | 'left' | 'right' | 'bottom start' | 'bottom end'
  }>(),
  { placement: 'bottom' }
)
const emit = defineEmits<{ dismiss: [] }>()

const { render } = useMessage()
const id = useId()
const messageId = `${id}-message`

// The text stays while the popover fades out, after its error is dropped.
const shown = shallowRef<Message[] | null>(props.error)
watch(
  () => props.error,
  (error) => {
    if (error) shown.value = error
  }
)

function onToggle(open: boolean) {
  if (!open) emit('dismiss')
}
</script>

<template>
  <v-menu
    :id="id"
    :model-value="error !== null"
    :location="placement"
    :open-on-click="false"
    :open-on-arrow="false"
    :capture-focus="false"
    :close-on-back="false"
    :close-on-content-click="false"
    @update:model-value="onToggle"
  >
    <template #activator="{ props: activator }">
      <!-- Not the attributes of a menu button: the control does not open it. -->
      <slot
        name="target"
        :trigger-attrs="{
          ...activator,
          'aria-haspopup': undefined,
          'aria-expanded': undefined,
          'aria-controls': undefined,
          'aria-owns': undefined,
          'aria-describedby': error ? messageId : undefined,
        }"
      />
    </template>
    <v-alert
      :model-value="true"
      color="error"
      variant="flat"
      elevation="4"
      max-width="384"
      closable
      :close-label="$t('common.close')"
      class="error-popover"
      @click:close="emit('dismiss')"
    >
      <span :id="messageId">{{ render(shown) }}</span>
    </v-alert>
  </v-menu>
</template>
