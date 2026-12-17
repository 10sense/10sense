<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import AppDialog from '@/features/app/components/AppDialog.vue'
import { useExpectedDowntime } from '@/features/app/composables/useExpectedDowntime'
import BootStatusIndicator from '../components/BootStatusIndicator.vue'
import { useSystemPowerStore, type PowerAction } from '../stores/systemPower'
import { mdiPower, mdiRefresh } from '@mdi/js'

/**
 * Shut down or restart the firewall. A modal asks first; once confirmed it stays
 * open with a spinner. If the request fails it closes, and the failure is
 * notified.
 */
const { t } = useTranslation()
const power = useSystemPowerStore()

/** What the modal asks about. Kept while it fades out, so its text does not vanish. */
const asked = shallowRef<PowerAction>(power.accepted ?? 'halt')
const working = computed(() => power.send.busy || !!power.accepted)
/** Open again on returning to the page while the firewall goes down. */
const open = shallowRef(working.value)
// The modal tells of the firewall going down, not the app's connection-lost dialog.
useExpectedDowntime(() => !!power.accepted)

const texts = computed(() =>
  asked.value === 'reboot'
    ? {
        title: t('power.reboot.title'),
        confirm: t('power.reboot.confirm'),
        button: t('power.reboot.button'),
        progress: t('power.reboot.progress'),
      }
    : {
        title: t('power.halt.title'),
        confirm: t('power.halt.confirm'),
        button: t('power.halt.button'),
        progress: t('power.halt.progress'),
      }
)

const progress = useTemplateRef<HTMLElement>('progress')

function ask(action: PowerAction) {
  asked.value = action
  open.value = true
}

async function confirm(action: PowerAction) {
  const sent = power.send.run(action)
  // The footer is gone, and the focus with it.
  await nextTick()
  progress.value?.focus()
  await sent
}

watch(
  () => power.send.busy,
  (busy) => {
    if (!busy && !power.accepted) open.value = false
  }
)
</script>

<template>
  <div class="power-page d-flex flex-column align-center justify-center ga-4">
    <h1 class="d-sr-only">{{ $t('app.sections.power.label') }}</h1>
    <v-btn
      color="error"
      variant="flat"
      size="large"
      class="power-button"
      :prepend-icon="mdiPower"
      aria-haspopup="dialog"
      @click="ask('halt')"
    >
      {{ $t('power.halt.button') }}
    </v-btn>

    <v-btn
      color="error"
      variant="flat"
      size="large"
      class="power-button"
      :prepend-icon="mdiRefresh"
      aria-haspopup="dialog"
      @click="ask('reboot')"
    >
      {{ $t('power.reboot.button') }}
    </v-btn>

    <AppDialog
      v-model="open"
      :title="texts.title"
      :locked="working"
    >
      <div
        v-if="working"
        ref="progress"
        tabindex="-1"
      >
        <BootStatusIndicator :message="texts.progress" />
      </div>
      <p
        v-else
        class="mb-0"
      >
        {{ texts.confirm }}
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
          @click="confirm(asked)"
        >
          {{ texts.button }}
        </v-btn>
      </template>
    </AppDialog>
  </div>
</template>

<style scoped>
/* The height of the view: below the top bar, less the content's padding (2rem). */
.power-page {
  min-height: calc(100vh - var(--v-layout-top, 0px) - 2rem);
}
.power-button {
  width: 16rem;
  padding-block: 1rem;
  font-size: 1.5rem;
}
</style>
