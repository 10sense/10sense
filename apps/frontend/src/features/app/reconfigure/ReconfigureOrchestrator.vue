<script setup lang="ts">
/**
 * Owns what is pending across the app: provides `ReconfigureContext` to
 * everything inside the app shell (see `useReconfigure`), over the reconfigure
 * store. Renders nothing of its own.
 */
import { nextTick, onBeforeUnmount, provide } from 'vue'
import { handlePendingNotices } from '@/lib/pendingNotice'
import { useReconfigureStore } from '@/features/app/stores/reconfigureStore'
import { createReconfigure, reconfigureKey } from './context'

const context = createReconfigure()
provide(reconfigureKey, context)

// Until the editors say which source they saved for: what is saved goes to the
// page's source marked last, else it is a toast. Removed with the editors' own `apply`.
const store = useReconfigureStore()
onBeforeUnmount(
  handlePendingNotices(async ({ notification }) => {
    // The notification comes with the change that marks the source: let that settle.
    await nextTick()
    const id = store.lastMarked
    if (!id || !store.saved[id]?.pending || !context.page.value.some((s) => s.id === id)) {
      return false
    }
    store.note(id, notification)
    return true
  })
)
</script>

<template>
  <slot />
</template>
