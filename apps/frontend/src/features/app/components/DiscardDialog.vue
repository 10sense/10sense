<script setup lang="ts">
import { useId, watch } from 'vue'
import { returnFocus } from '../composables/modalDrawer'
import { answerLeave, isAskingToLeave } from '../leaveGuard'
import AppDialog from './AppDialog.vue'

/**
 * "Discard changes?": asked once for the whole app, before a navigation throws
 * away unsaved edits (`installLeaveGuard`). Mounted by the shell.
 */
const messageId = useId()
const keepId = useId()

/**
 * What had the focus, or the title of the open drawer: the dialog has no
 * activator to give it back to. Also when leaving, so that a drawer still has
 * the focus as it closes and passes it on to its row (`RouteDrawer`).
 */
let trigger: Element | null = null
watch(
  isAskingToLeave,
  (asking) => {
    if (asking) {
      const focused = document.activeElement
      trigger =
        focused && focused !== document.body ? focused : document.querySelector('.route-drawer h2')
    } else {
      returnFocus(trigger, { preventScroll: true })
      trigger = null
    }
  },
  // Before the dialog takes the focus, and before the page changes.
  { flush: 'sync' }
)
</script>

<template>
  <AppDialog
    :model-value="isAskingToLeave"
    :title="$t('app.form.discard.title')"
    :aria-describedby="messageId"
    :initial-focus="`[id='${keepId}']`"
    @update:model-value="!$event && answerLeave(false)"
  >
    <p
      :id="messageId"
      class="mb-0"
    >
      {{ $t('app.form.discard.message') }}
    </p>
    <template #footer="{ cancel }">
      <v-btn
        :id="keepId"
        variant="text"
        @click="cancel"
      >
        {{ $t('app.form.discard.keep') }}
      </v-btn>
      <v-btn
        color="error"
        variant="flat"
        @click="answerLeave(true)"
      >
        {{ $t('app.form.discard.confirm') }}
      </v-btn>
    </template>
  </AppDialog>
</template>
