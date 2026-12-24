<script setup lang="ts">
import { ref, useId } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiContentCopy } from '@mdi/js'
import ActionError from '@/features/app/components/ActionError.vue'
import AppDialog from '@/features/app/components/AppDialog.vue'
import DisabledHint from '@/features/app/components/DisabledHint.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useCloseAfter } from '@/features/app/composables/useCloseAfter'
import { editPath, interfacesPaths } from '../../paths'
import { useWirelessStore, type CloneSource } from '../stores/wireless'

/**
 * Clone device, in the footer of a wireless device's drawer: asks for the
 * description and, of a device that holds its parent's common settings,
 * whether to move them. Then opens the clone's drawer.
 */
const props = defineProps<{
  source: CloneSource
  parent: string
  /** The device holds the common settings. */
  common: boolean
  disabled?: boolean
  /** Why it is disabled. */
  hint?: string
}>()

const { t } = useTranslation()
const store = useWirelessStore()
const closeAfter = useCloseAfter(interfacesPaths.wirelessDevices)

const id = useId()
const open = ref(false)
const description = ref('')
const move = ref(true)

function start() {
  const { descr } = props.source.form
  description.value = descr ? t('interfaces.wireless.devices.clone.copy_of', { name: descr }) : ''
  move.value = true
  open.value = true
}

function submit() {
  void closeAfter(
    () => store.clone.run(props.source, description.value, props.common && move.value),
    () => editPath(interfacesPaths.wirelessDevices, store.cloned ?? '')
  )
}
</script>

<template>
  <DisabledHint :hint="disabled ? hint : undefined">
    <v-btn
      :disabled="disabled"
      :prepend-icon="mdiContentCopy"
      @click="start"
    >
      {{ $t('interfaces.wireless.devices.clone.label') }}
    </v-btn>
  </DisabledHint>
  <AppDialog
    v-model="open"
    :title="$t('interfaces.wireless.devices.clone.title', { name: source.device })"
    :locked="store.clone.busy"
    :initial-focus="`#${id}-descr`"
    :aria-describedby="`${id}-effect`"
  >
    <p :id="`${id}-effect`">
      {{ $t('interfaces.wireless.devices.clone.effect', { parent }) }}
    </p>
    <ActionError :action="store.clone" />
    <v-form
      :id="`${id}-form`"
      @submit.prevent="submit"
    >
      <TextField
        :id="`${id}-descr`"
        v-model="description"
        :label="$t('interfaces.wireless.devices.fields.descr.label')"
        :readonly="store.clone.busy"
      />
      <template v-if="common">
        <CheckField
          :id="`${id}-move`"
          v-model="move"
          :label="$t('interfaces.wireless.devices.clone.move')"
          :disabled="store.clone.busy"
        />
        <div class="text-medium-emphasis">
          {{ $t('interfaces.wireless.devices.clone.move_effect', { name: source.device }) }}
        </div>
      </template>
    </v-form>
    <template #footer="{ cancel }">
      <v-btn
        color="secondary"
        variant="plain"
        :disabled="store.clone.busy"
        @click="cancel"
      >
        {{ $t('common.cancel') }}
      </v-btn>
      <v-btn
        type="submit"
        :form="`${id}-form`"
        color="primary"
        variant="flat"
        :loading="store.clone.busy"
      >
        {{ $t('interfaces.wireless.devices.clone.label') }}
      </v-btn>
    </template>
  </AppDialog>
</template>
