<script setup lang="ts">
import { shallowRef, useId, watch } from 'vue'
import { mdiDownload } from '@mdi/js'
import AppDialog from '@/features/app/components/AppDialog.vue'
import ClipboardCopyButton from '@/features/app/components/ClipboardCopyButton.vue'
import { saveText } from '@/lib/download'
import type { NewApiKey } from '../stores/apiKeys'

/**
 * A dialog with a key that was just created and its secret: the one time that it
 * is shown. Open while there is a key, and closed only by its Done button.
 */
const props = defineProps<{ username: string; apiKey: NewApiKey | null }>()
const emit = defineEmits<{
  done: []
  /** The dialog is gone from the screen. */
  closed: []
}>()

const id = useId()

/** The key on screen: it stays while the dialog fades out, and no longer. */
const shown = shallowRef<NewApiKey | null>(null)
watch(
  () => props.apiKey,
  (apiKey) => {
    if (apiKey) shown.value = apiKey
  },
  { immediate: true }
)
function onClosed() {
  shown.value = null
  emit('closed')
}
/** The same file as the firewall's own GUI. */
function download() {
  if (!shown.value) return
  const { key, secret, hostname } = shown.value
  saveText(`key=${key}\nsecret=${secret}\n`, `${hostname}_${props.username}_apikey.txt`)
}
</script>

<template>
  <AppDialog
    :model-value="!!apiKey"
    :title="$t('settings.users.users.api_keys.new_title')"
    :aria-describedby="`${id}-created`"
    locked
    wide
    @after-leave="onClosed"
  >
    <p
      :id="`${id}-created`"
      class="mb-4"
    >
      {{ $t('settings.users.users.api_keys.created') }}
    </p>
    <label
      :for="`${id}-key`"
      class="text-body-medium font-weight-medium d-block mb-1"
      >{{ $t('settings.users.users.api_keys.fields.key.label') }}</label
    >
    <v-text-field
      :id="`${id}-key`"
      :model-value="shown?.key"
      readonly
      autocomplete="off"
      class="text-mono mb-6"
    >
      <template #append-inner>
        <ClipboardCopyButton
          :content="shown?.key ?? ''"
          :label="$t('settings.users.users.api_keys.copy_key')"
          size="x-small"
        />
      </template>
    </v-text-field>
    <label
      :for="`${id}-secret`"
      class="text-body-medium font-weight-medium d-block mb-1"
      >{{ $t('settings.users.users.api_keys.fields.secret.label') }}</label
    >
    <v-text-field
      :id="`${id}-secret`"
      :model-value="shown?.secret"
      readonly
      autocomplete="off"
      class="text-mono mb-2"
    >
      <template #append-inner>
        <ClipboardCopyButton
          :content="shown?.secret ?? ''"
          :label="$t('settings.users.users.api_keys.copy_secret')"
          size="x-small"
        />
      </template>
    </v-text-field>
    <template #footer>
      <v-btn
        variant="plain"
        :prepend-icon="mdiDownload"
        @click="download"
      >
        {{ $t('settings.users.users.api_keys.download') }}
      </v-btn>
      <v-btn
        variant="flat"
        color="primary"
        @click="emit('done')"
      >
        {{ $t('common.done') }}
      </v-btn>
    </template>
  </AppDialog>
</template>
