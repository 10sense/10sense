<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useFormContext } from '../composables/useFormChecks'
import { keepsDrawer } from '../formStays'
import { leaveUnasked, useUnsavedChanges } from '../leaveGuard'
import DrawerFrame from './DrawerFrame.vue'

/**
 * The detail drawer of a route (`DrawerFrame`), over the list.
 *
 * The route owns the open state: the drawer opens when a create/edit route
 * mounts it, and closing it navigates to `closeTo`. With unsaved edits
 * (`useFormChecks().dirty`, from the form in it) the close button, Escape, a
 * click beside the drawer and any navigation ask first (`installLeaveGuard`);
 * Cancel discards them. While the form saves (`saving`) the drawer waits for
 * the answer, which closes it or shows why not: its close button and Cancel are
 * disabled, Escape does nothing and a navigation elsewhere is refused.
 * Presentational only; the feature view supplies the fields and the footer
 * buttons.
 */
const props = defineProps<{
  title: string
  /** Route to go back to when the drawer closes (the list). */
  closeTo: string
  /** What it shows is not there yet: a placeholder card instead of its content. */
  loading?: boolean
  /** Its form is being saved: the edits are sent, so leaving it asks nothing. */
  saving?: boolean
}>()
defineSlots<{
  default?(): unknown
  /** The buttons: `cancel` discards unsaved edits, `close` asks about them first. */
  footer?(props: { close: () => Promise<void>; cancel: () => Promise<void> }): unknown
}>()

const router = useRouter()
/** Drawers without a form have no unsaved edits. */
const form = useFormContext()
const dirty = computed(() => form?.dirty.value ?? false)
useUnsavedChanges({
  dirty,
  saving: () => props.saving,
  stays: keepsDrawer,
  settledWithDrawer: true,
})

// Closing is a navigation: leaving the create/edit route unmounts the drawer.
async function close() {
  // The save closes it, or its failure needs the edits still there.
  if (props.saving) return
  await router.push(props.closeTo)
}

async function cancel() {
  if (props.saving) return
  await leaveUnasked(router, props.closeTo)
}

defineExpose({ close, dirty })
</script>

<template>
  <DrawerFrame
    :title="title"
    :loading="loading"
    :busy="saving"
    @close="close"
  >
    <slot />
    <template #footer>
      <slot
        name="footer"
        :close="close"
        :cancel="cancel"
      />
    </template>
  </DrawerFrame>
</template>
