<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import { useMessage } from '@/lib/useMessage'
import Notice from '@/features/app/components/Notice.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import TypedConfirmDialog from '../TypedConfirmDialog.vue'
import { useFactoryDefaultsStore } from '../../stores/backup/defaults'

/**
 * The "Factory defaults" card. The button only opens the confirmation: nothing is
 * sent until the user has typed the word and confirmed.
 *
 * Upstream's legacy page asks with a plain Yes button, and then deletes the
 * configuration, its backups and the logs, and powers the firewall off.
 */
const { render } = useMessage()
const defaults = useFactoryDefaultsStore()

const confirming = shallowRef(false)

// The dialog shows the error itself, so the slice must not also toast it.
let detach: (() => void) | undefined
onMounted(() => (detach = defaults.reset.attach()))
onBeforeUnmount(() => detach?.())

function open() {
  defaults.reset.clear()
  confirming.value = true
}

function reset() {
  void defaults.reset.run()
}

// Whichever call the firewall accepted, also one started by an earlier card.
watch(
  () => defaults.isScheduled,
  (scheduled) => {
    if (scheduled) confirming.value = false
  }
)
</script>

<template>
  <SettingsCard
    :title="$t('settings.backup.backups.sections.factory_defaults')"
    :description="$t('settings.backup.backups.factory.description')"
    danger
  >
    <template #notice>
      <p
        v-if="defaults.defaultIp"
        class="text-body-small text-medium-emphasis"
      >
        {{ $t('settings.backup.backups.factory.lan_address', { ip: defaults.defaultIp }) }}
      </p>
      <Notice
        v-if="defaults.isScheduled"
        variant="warning"
      >
        {{ $t('settings.backup.backups.factory.scheduled') }}
      </Notice>
    </template>
    <template #actions>
      <v-btn
        color="error"
        variant="outlined"
        size="small"
        :disabled="defaults.isScheduled"
        @click="open"
      >
        {{ $t('settings.backup.backups.factory.label') }}
      </v-btn>
    </template>
  </SettingsCard>
  <TypedConfirmDialog
    v-model="confirming"
    :title="$t('settings.backup.backups.factory.title')"
    :effect="$t('settings.backup.backups.factory.effect')"
    :word="$t('settings.backup.backups.factory.confirm_word')"
    :confirm-label="$t('settings.backup.backups.factory.proceed')"
    :busy="defaults.reset.busy"
    :error="render(defaults.reset.error)"
    @confirm="reset"
  />
</template>
