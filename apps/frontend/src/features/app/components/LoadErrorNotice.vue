<script setup lang="ts">
import { nextTick, useTemplateRef, watch } from 'vue'
import type { Message } from '@shared/i18n/message'
import { useMessage } from '@/lib/useMessage'
import StateNotice from './StateNotice.vue'

/**
 * Why something could not load, in the place of what did not: a missing
 * privilege, an error of the firewall, or an answer that is not as expected. Each
 * component says so for its own data. No Retry, and no toast. A firewall that does
 * not answer never gets here: reads wait for it under the app shell's overlay
 * (lib/apiOutage).
 *
 * With a slot, that is the content, which goes while there is an `error`. It is
 * hidden and not removed: what the user chose in it is there when a later load
 * works. Without one, the caller leaves the content out.
 */
const props = defineProps<{
  /** The failed load's message; null while it has not failed. */
  error: Message[] | null | undefined
}>()
defineSlots<{ default?(): unknown }>()

const { render } = useMessage()

const notice = useTemplateRef<HTMLElement>('notice')
const content = useTemplateRef<HTMLElement>('content')
defineExpose({
  /** The notice's element, for the focus of a control outside the slot that goes with it. */
  notice,
})
// The control in use may go with the content.
watch(
  () => !!props.error,
  async (failed) => {
    if (!failed) return
    await nextTick()
    if (content.value?.contains(document.activeElement)) {
      notice.value?.focus({ preventScroll: true })
    }
  }
)
</script>

<template>
  <div>
    <div
      v-if="error"
      ref="notice"
      tabindex="-1"
    >
      <StateNotice
        state="error"
        :message="render(error)"
      />
    </div>
    <div
      v-if="$slots.default"
      v-show="!error"
      ref="content"
    >
      <slot />
    </div>
  </div>
</template>
