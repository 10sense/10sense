<script setup lang="ts">
import { computed, nextTick, onScopeDispose, reactive, useTemplateRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import AppDialog from '@/features/app/components/AppDialog.vue'
import { useExpectedDowntime } from '@/features/app/composables/useExpectedDowntime'
import { bus } from '@/lib/bus'
import BootStatusIndicator from '../components/BootStatusIndicator.vue'
import { useSystemPowerStore, type PowerAction } from '../stores/systemPower'
import { useSessionStore } from '@/store/sessionStore'
import { mdiPower, mdiRefresh } from '@mdi/js'

/**
 * Shut down or restart the firewall. Each action has a button that opens its own
 * modal, which asks first; once confirmed it stays open with a spinner. If the
 * request fails it closes, and the failure is notified.
 */
const { t } = useTranslation()
const power = useSystemPowerStore()

const ACTIONS: { action: PowerAction; icon: string }[] = [
  { action: 'halt', icon: mdiPower },
  { action: 'reboot', icon: mdiRefresh },
]
// Each has a privilege of its own.
const session = useSessionStore()
const actions = computed(() =>
  ACTIONS.filter(({ action }) => session.can(`/api/core/system/${action}`))
)

const texts = computed<
  Record<PowerAction, { title: string; confirm: string; button: string; progress: string }>
>(() => ({
  halt: {
    title: t('power.halt.title'),
    confirm: t('power.halt.confirm'),
    button: t('power.halt.button'),
    progress: t('power.halt.progress'),
  },
  reboot: {
    title: t('power.reboot.title'),
    confirm: t('power.reboot.confirm'),
    button: t('power.reboot.button'),
    progress: t('power.reboot.progress'),
  },
}))

const working = computed(() => power.send.busy || !!power.accepted)
/** Open on returning to the page while the firewall goes down: the action in progress reopens. */
const open = reactive<Record<PowerAction, boolean>>({ halt: false, reboot: false })
open[power.accepted ?? 'halt'] = working.value
// The modal tells of the firewall going down, not the app's connection-lost dialog.
useExpectedDowntime(() => !!power.accepted)

// Only the open dialog renders its progress, so the ref holds at most one element.
const progress = useTemplateRef<HTMLElement[]>('progress')

async function confirm(action: PowerAction) {
  const sent = power.send.run(action)
  // The footer is gone, and the focus with it.
  await nextTick()
  progress.value?.at(0)?.focus()
  await sent
}

// Back to the dashboard once the firewall is.
const router = useRouter()
const toDashboard = () => void router.push({ name: 'Dashboard' })
bus.on('instance:up', toDashboard)
onScopeDispose(() => bus.off('instance:up', toDashboard))

// Closed when the request fails, or once the firewall is back.
watch(working, (now) => {
  if (now) return
  open.halt = false
  open.reboot = false
})
</script>

<template>
  <div class="power-page d-flex flex-column align-center justify-center ga-4">
    <h1 class="d-sr-only">{{ $t('app.sections.power.label') }}</h1>

    <AppDialog
      v-for="{ action, icon } in actions"
      :key="action"
      v-model="open[action]"
      :title="texts[action].title"
      :locked="working"
    >
      <template #activator="{ props: trigger }">
        <v-btn
          v-bind="trigger"
          color="error"
          variant="flat"
          size="x-large"
          class="power-button text-headline-small"
          :prepend-icon="icon"
        >
          {{ texts[action].button }}
        </v-btn>
      </template>

      <div
        v-if="working"
        ref="progress"
        tabindex="-1"
      >
        <BootStatusIndicator :message="texts[action].progress" />
      </div>
      <p
        v-else
        class="mb-0"
      >
        {{ texts[action].confirm }}
      </p>
      <template
        v-if="!working"
        #footer="{ cancel }"
      >
        <v-btn
          variant="outlined"
          @click="cancel"
        >
          {{ $t('common.cancel') }}
        </v-btn>
        <v-btn
          color="error"
          variant="flat"
          @click="confirm(action)"
        >
          {{ texts[action].button }}
        </v-btn>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
/* CSS kept: Vuetify has no height utility between the bars. The height of the
   view: between the top and bottom bars, less the content's padding (2rem). */
.power-page {
  min-height: calc(100vh - var(--v-layout-top, 0px) - var(--v-layout-bottom, 0px) - 2rem);
}
/* CSS kept, as asked in review: a width belongs here, not in a prop. */
.power-button {
  width: 16rem;
}
</style>
