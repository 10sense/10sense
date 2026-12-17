<script setup lang="ts">
/** The buttons of the high-availability status tab: restart all its services. */
import { computed } from 'vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import { useHasyncStatusStore } from '../../stores/high-availability/status'

const store = useHasyncStatusStore()

/** The restart of nothing would, upstream, restart a service without a name. */
const canRestartAll = computed(
  () => store.connection === 'connected' && store.services.rows.length > 0 && !store.act.busy
)

function restartAll() {
  void store.act.run({ action: 'restart_all' })
}
</script>

<template>
  <ConfirmingButton
    color="primary"
    variant="outlined"
    size="small"
    :title="$t('settings.high_availability.status.actions.restart_all.title')"
    :message="$t('settings.high_availability.status.actions.restart_all.message')"
    :confirm-label="$t('settings.high_availability.status.actions.restart_all.proceed')"
    :loading="store.act.running === 'restart_all'"
    :disabled="!canRestartAll"
    @confirm="restartAll"
  >
    {{ $t('settings.high_availability.status.actions.restart_all.label') }}
  </ConfirmingButton>
</template>
