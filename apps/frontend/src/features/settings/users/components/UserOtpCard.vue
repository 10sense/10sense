<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { mdiDownload, mdiEye, mdiEyeOff, mdiKey } from '@mdi/js'
import QRCode from 'qrcode'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import ActionError from '@/features/app/components/ActionError.vue'
import ClipboardCopyButton from '@/features/app/components/ClipboardCopyButton.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { saveBase64 } from '@/lib/download'
import { useUsersStore } from '../stores/users'

/**
 * The OTP seed in the user drawer (the model). One that the user already has is
 * hidden until asked for; a new one is shown, as it goes into an authenticator.
 *
 * Not a password input: next to the password it would look like its
 * confirmation, and a browser that fills in both would replace the seed. While
 * hidden, the field is read-only and does not hold the seed.
 *
 * The QR code is shown with the seed. The firewall makes its address, so a seed
 * that was typed in has none.
 */
const props = defineProps<{
  error?: string
  /** The `otpauth://` address of the seed that the user already has. */
  savedUri?: string
  /** As edited: names the account in an authenticator. */
  username: string
}>()
const seed = defineModel<string>({ required: true })

const text = useFieldText('settings.users.users')
const { newSeed } = useUsersStore()

const hadSeed = seed.value !== ''
const isHidden = ref(hadSeed)
const shownSeed = computed({
  get: () => (isHidden.value ? '' : seed.value),
  set(value) {
    // A script, such as a password manager's, can write to a read-only field.
    if (!isHidden.value) seed.value = value
  },
})

/** The last seed that came from the firewall, and its address. */
const issued = ref({ seed: seed.value, uri: props.savedUri ?? '' })
const hasQr = computed(
  () => !isHidden.value && issued.value.uri !== '' && seed.value === issued.value.seed
)
const accountName = computed(() => props.username.trim())
const qrUri = computed(() => (hasQr.value && accountName.value ? accountUri() : ''))

/**
 * The firewall's address with the name as edited. It puts the name and the seed
 * in unescaped, so only the host and what follows the seed are taken from it.
 */
function accountUri() {
  const { seed: secret, uri } = issued.value
  const query = uri.indexOf('?')
  const host = uri.slice(uri.lastIndexOf('@', query) + 1, query)
  const rest = uri.slice(query + `?secret=${secret}`.length)
  // As the firewall reads a seed: in upper case, without what is not base32.
  const base32 = secret.toUpperCase().replace(/[^A-Z2-7]/g, '')
  return `otpauth://totp/${encodeURIComponent(accountName.value)}@${host}?secret=${base32}${rest}`
}

const qr = ref('')
watch(qrUri, async (uri) => {
  qr.value = ''
  if (!uri) return
  const url = await QRCode.toDataURL(uri, { margin: 2, width: 256 })
  if (uri === qrUri.value) qr.value = url
})
/** The image alone: the data URL without its `data:image/png;base64,`. */
const qrPng = computed(() => qr.value.replace(/^.*,/, ''))

function generate() {
  // The answer is lost on a drawer that shows another user by then.
  void newSeed.run((generated, uri) => {
    seed.value = generated
    issued.value = { seed: generated, uri }
    isHidden.value = false
  })
}
</script>

<template>
  <SettingsCard :title="text.section('otp')">
    <template #notice>
      <ActionError :action="newSeed" />
    </template>
    <TextField
      id="user-otp_seed"
      v-model="shownSeed"
      type="text"
      autocomplete="off"
      :readonly="isHidden"
      :placeholder="isHidden ? $t('settings.users.users.seed.hidden') : undefined"
      :label="text.label('otp_seed')"
      :help="text.help('otp_seed')"
      :error="error"
    >
      <template
        v-if="hadSeed"
        #append
      >
        <v-btn
          :icon="isHidden ? mdiEye : mdiEyeOff"
          variant="text"
          size="x-small"
          :aria-label="
            isHidden ? $t('settings.users.users.seed.show') : $t('settings.users.users.seed.hide')
          "
          @click="isHidden = !isHidden"
        />
      </template>
    </TextField>
    <p
      v-if="hasQr && !accountName"
      class="text-medium-emphasis mb-4"
    >
      {{ $t('settings.users.users.seed.qr_needs_name') }}
    </p>
    <v-expand-transition>
      <div v-if="qr">
        <img
          :src="qr"
          :alt="$t('settings.users.users.seed.qr_alt')"
          class="d-block mb-2"
          width="256"
          height="256"
        />
        <div class="d-flex ga-2 mb-4">
          <v-btn
            variant="text"
            :prepend-icon="mdiDownload"
            @click="saveBase64(qrPng, `${accountName}_otp.png`)"
          >
            {{ $t('settings.users.users.seed.download') }}
          </v-btn>
          <ClipboardCopyButton
            :content="qrPng"
            image
          >
            {{ $t('settings.users.users.seed.copy') }}
          </ClipboardCopyButton>
        </div>
      </div>
    </v-expand-transition>
    <template #actions>
      <v-btn
        variant="text"
        :prepend-icon="mdiKey"
        :loading="newSeed.busy"
        :disabled="newSeed.busy"
        @click="generate"
      >
        {{ $t('settings.users.users.seed.generate') }}
      </v-btn>
    </template>
  </SettingsCard>
</template>
