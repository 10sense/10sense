<script setup lang="ts">
import { nextTick, ref, useId } from 'vue'
import { BButton, BFormInput, BInputGroup } from 'bootstrap-vue-next'
import type { Message } from '@shared/i18n/message'
import { copyText } from '@/lib/clipboard'
import { saveText } from '@/lib/download'
import { useMessage } from '@/lib/useMessage'
import type { NewApiKey } from '../../stores/users/apiKeys'

/** A key that was just created, with its secret: the one time that it is shown. */
const props = defineProps<{ username: string; apiKey: NewApiKey }>()

const { render } = useMessage()
const id = useId()

const copyResult = ref<Message | null>(null)
async function copy(value: string) {
  // Emptied first, so that the same result is announced again.
  copyResult.value = null
  await nextTick()
  copyResult.value = (await copyText(value)).message
}

/** The same file as the firewall's own GUI. */
function download() {
  const { key, secret, hostname } = props.apiKey
  saveText(`key=${key}\nsecret=${secret}\n`, `${hostname}_${props.username}_apikey.txt`)
}
</script>

<template>
  <div
    role="group"
    tabindex="-1"
    :aria-labelledby="`${id}-created`"
  >
    <p
      :id="`${id}-created`"
      class="small mb-2"
    >
      {{ $t('settings.users.users.api_keys.created') }}
    </p>
    <!-- Enter in an input would save the user whose drawer this is. -->
    <div class="mb-2">
      <label
        :for="`${id}-key`"
        class="form-label small mb-1"
        >{{ $t('settings.users.users.api_keys.fields.key.label') }}</label
      >
      <BInputGroup size="sm">
        <BFormInput
          :id="`${id}-key`"
          :model-value="apiKey.key"
          readonly
          autocomplete="off"
          class="font-monospace"
          @keydown.enter.prevent
        />
        <BButton
          variant="outline-secondary"
          :aria-label="$t('settings.users.users.api_keys.copy_key')"
          @click="copy(apiKey.key)"
        >
          {{ $t('settings.users.users.api_keys.copy') }}
        </BButton>
      </BInputGroup>
    </div>
    <div class="mb-2">
      <label
        :for="`${id}-secret`"
        class="form-label small mb-1"
        >{{ $t('settings.users.users.api_keys.fields.secret.label') }}</label
      >
      <BInputGroup size="sm">
        <BFormInput
          :id="`${id}-secret`"
          :model-value="apiKey.secret"
          readonly
          autocomplete="off"
          class="font-monospace"
          @keydown.enter.prevent
        />
        <BButton
          variant="outline-secondary"
          :aria-label="$t('settings.users.users.api_keys.copy_secret')"
          @click="copy(apiKey.secret)"
        >
          {{ $t('settings.users.users.api_keys.copy') }}
        </BButton>
      </BInputGroup>
    </div>
    <p
      class="small text-body-secondary mb-2"
      role="status"
    >
      {{ render(copyResult) }}
    </p>
    <BButton
      size="sm"
      variant="outline-secondary"
      @click="download"
    >
      {{ $t('settings.users.users.api_keys.download') }}
    </BButton>
  </div>
</template>
