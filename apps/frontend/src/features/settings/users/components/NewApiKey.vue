<script setup lang="ts">
import { nextTick, ref, shallowRef, useId, watch } from 'vue'
import { mdiContentCopy, mdiDownload } from '@mdi/js'
import type { Message } from '@shared/i18n/message'
import AppDialog from '@/features/app/components/AppDialog.vue'
import { copyText } from '@/lib/clipboard'
import { saveText } from '@/lib/download'
import { useMessage } from '@/lib/useMessage'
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

const { render } = useMessage()
const id = useId()

const copyResult = ref<Message | null>(null)
/** The key on screen: it stays while the dialog fades out, and no longer. */
const shown = shallowRef<NewApiKey | null>(null)
watch(
  () => props.apiKey,
  (apiKey) => {
    if (!apiKey) return
    shown.value = apiKey
    copyResult.value = null
  },
  { immediate: true }
)
function onClosed() {
  shown.value = null
  copyResult.value = null
  emit('closed')
}
async function copy(value: string) {
  // Emptied first, so that the same result is announced again.
  copyResult.value = null
  await nextTick()
  copyResult.value = (await copyText(value)).message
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
        <v-btn
          :icon="mdiContentCopy"
          variant="text"
          size="x-small"
          :aria-label="$t('settings.users.users.api_keys.copy_key')"
          @click="shown && copy(shown.key)"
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
        <v-btn
          :icon="mdiContentCopy"
          variant="text"
          size="x-small"
          :aria-label="$t('settings.users.users.api_keys.copy_secret')"
          @click="shown && copy(shown.secret)"
        />
      </template>
    </v-text-field>
    <p
      class="text-body-small text-medium-emphasis mb-0"
      role="status"
    >
      {{ render(copyResult) }}
    </p>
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
