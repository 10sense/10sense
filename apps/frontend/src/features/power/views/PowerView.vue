<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue'
import { BModal } from 'bootstrap-vue-next'
import BootStatusIndicator from '../components/BootStatusIndicator.vue'
import { useSystemPowerStore, type PowerAction } from '../stores/systemPower'
import { mdiPower, mdiRefresh } from '@mdi/js'

/**
 * Shut down or restart the firewall. A modal asks first; once confirmed it stays
 * open with a spinner. If the request fails it closes, and the failure is
 * notified.
 */
const power = useSystemPowerStore()

/** What the modal asks about. Kept while it fades out, so its text does not vanish. */
const asked = shallowRef<PowerAction>(power.accepted ?? 'halt')
const working = computed(() => power.send.busy || !!power.accepted)
/** Open again on returning to the page while the firewall goes down. */
const open = shallowRef(working.value)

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
  <div class="h-100 d-flex flex-column align-center justify-center ga-4">
    <h1 class="d-sr-only">{{ $t('app.sections.power.label') }}</h1>
    <v-btn
      color="error"
      variant="flat"
      size="large"
      class="power-button d-flex align-center justify-center ga-2"
      aria-haspopup="dialog"
      @click="ask('halt')"
    >
      <v-icon
        :icon="mdiPower"
        aria-hidden="true"
      />
      {{ $t('power.halt.button') }}
    </v-btn>

    <v-btn
      color="error"
      variant="flat"
      size="large"
      class="power-button d-flex align-center justify-center ga-2"
      aria-haspopup="dialog"
      @click="ask('reboot')"
    >
      <v-icon
        :icon="mdiRefresh"
        aria-hidden="true"
      />
      {{ $t('power.reboot.button') }}
    </v-btn>

    <!-- bootstrap-vue-next 1.5.0: BModal does not set aria-modal. -->
    <BModal
      v-if="asked === 'reboot'"
      v-model="open"
      :title="$t('power.reboot.title')"
      title-tag="h2"
      title-class="fs-5"
      aria-modal="true"
      centered
      :header-close-label="$t('common.close')"
      :no-header-close="working"
      :no-close-on-backdrop="working"
      :no-close-on-esc="working"
      :no-footer="working"
    >
      <div
        v-if="working"
        ref="progress"
        tabindex="-1"
      >
        <BootStatusIndicator :message="$t('power.reboot.progress')" />
      </div>
      <p
        v-else
        class="mb-0"
      >
        {{ $t('power.reboot.confirm') }}
      </p>
      <template #footer="{ cancel }">
        <v-btn
          variant="outlined"
          @click="cancel"
        >
          {{ $t('common.cancel') }}
        </v-btn>
        <v-btn
          color="error"
          variant="flat"
          @click="confirm('reboot')"
        >
          {{ $t('power.reboot.button') }}
        </v-btn>
      </template>
    </BModal>
    <BModal
      v-else
      v-model="open"
      :title="$t('power.halt.title')"
      title-tag="h2"
      title-class="fs-5"
      aria-modal="true"
      centered
      :header-close-label="$t('common.close')"
      :no-header-close="working"
      :no-close-on-backdrop="working"
      :no-close-on-esc="working"
      :no-footer="working"
    >
      <div
        v-if="working"
        ref="progress"
        tabindex="-1"
      >
        <BootStatusIndicator :message="$t('power.halt.progress')" />
      </div>
      <p
        v-else
        class="mb-0"
      >
        {{ $t('power.halt.confirm') }}
      </p>
      <template #footer="{ cancel }">
        <v-btn
          variant="outlined"
          @click="cancel"
        >
          {{ $t('common.cancel') }}
        </v-btn>
        <v-btn
          color="error"
          variant="flat"
          @click="confirm('halt')"
        >
          {{ $t('power.halt.button') }}
        </v-btn>
      </template>
    </BModal>
  </div>
</template>

<style scoped>
.power-button {
  width: 16rem;
  padding-block: 1rem;
  font-size: 1.5rem;
}
</style>
