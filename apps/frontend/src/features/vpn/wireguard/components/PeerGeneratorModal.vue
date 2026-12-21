<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import QRCode from 'qrcode'
import AppDialog from '@/features/app/components/AppDialog.vue'
import DisabledHint from '@/features/app/components/DisabledHint.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import IpField from '@/features/app/components/form/IpField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useRemoteChecks } from '@/features/app/composables/useRemoteChecks'
import { endpointOf, usePeerGeneratorStore, type PeerMode } from '../stores/peerGenerator'
import { useTranslation } from 'i18next-vue'
import { useMessage } from '@/lib/useMessage'
import { mdiCog } from '@mdi/js'

const { t } = useTranslation()
const { render } = useMessage()

/**
 * Makes a peer for an instance and shows what the other end needs: for a new
 * device the whole configuration (text and QR code), for an existing peer the
 * [Peer] block describing this instance.
 */
const store = usePeerGeneratorStore()
const {
  generator,
  generatorOpen: open,
  generatorBusy: busy,
  generatorError: error,
  generatorValidations: saveErrors,
  peerConfig,
} = storeToRefs(store)

/**
 * The peer as it would be saved, while there is one to save: the firewall
 * checks it against the peer model as it is filled in.
 */
const draft = computed(() =>
  generator.value && !generator.value.review && !generator.value.saved
    ? { mode: generator.value.mode, ...generator.value.form }
    : null
)
/** The peer as the generator opened it: its "required" messages wait for an edit. */
const opened = ref<Record<string, unknown> | null>(null)
watch(draft, (now, before) => {
  if (!now) opened.value = null
  else if (!before) opened.value = JSON.parse(JSON.stringify(now)) as Record<string, unknown>
})
const checks = useRemoteChecks(draft, opened, () => () => store.checkPeer())
/** The firewall's messages: from its check as the form is filled in, or on save. */
const errors = computed<Record<string, string>>(() => ({
  ...checks.errors.value,
  ...saveErrors.value,
}))

// Example values are the same in every language: they show a format, not a word.
const examples = {
  tunnel: '10.0.0.2/32',
  network: '192.168.50.0/24',
  host: 'vpn.example.com',
  port: '51820',
}

const modes = computed<{ mode: PeerMode; title: string }[]>(() => [
  { mode: 'device', title: t('vpn.generator.modes.device.title') },
  { mode: 'peer', title: t('vpn.generator.modes.peer.title') },
])
const tab = computed({
  get: () => (generator.value?.mode === 'peer' ? 1 : 0),
  set: (index: number) => store.setMode(modes.value[index]?.mode ?? 'device'),
})

// A device can't connect with a configuration that lacks these.
const complete = computed(
  () =>
    !!generator.value?.form.privkey &&
    !!endpointOf(generator.value.form) &&
    !!generator.value.form.allowedIps
)

// A new device's keys are made on request; there is nothing to save before.
const needsKeys = computed(
  () => generator.value?.mode === 'device' && !generator.value.form.privkey
)

// IP fields still holding text that is not an address.
const invalid = reactive<Record<string, boolean>>({})
const hasInvalid = computed(() => Object.values(invalid).some(Boolean))
watch(
  () => [generator.value?.mode, open.value],
  () => Object.keys(invalid).forEach((key) => delete invalid[key])
)
const showQr = computed(() => generator.value?.mode === 'device' && complete.value)

const qr = ref('')
watch(
  () => (showQr.value ? peerConfig.value : ''),
  async (config) => {
    qr.value = ''
    if (!config) return
    const url = await QRCode.toDataURL(config, { margin: 2, width: 256 })
    if (config === peerConfig.value) qr.value = url
  }
)

const copied = ref<'yes' | 'failed' | null>(null)
watch(peerConfig, () => (copied.value = null))

async function copy() {
  try {
    await navigator.clipboard.writeText(peerConfig.value)
    copied.value = 'yes'
  } catch {
    copied.value = 'failed'
  }
}
</script>

<template>
  <AppDialog
    :model-value="open"
    :title="generator?.review ? $t('vpn.generator.title_review') : $t('vpn.generator.title')"
    wide
    @update:model-value="!$event && open && store.closeGenerator()"
  >
    <p
      v-if="!generator && busy"
      class="text-medium-emphasis"
      role="status"
    >
      {{ $t('common.loading') }}
    </p>
    <v-alert
      :model-value="!!error"
      color="error"
      class="mb-3"
    >
      {{ render(error) }}
    </v-alert>
    <v-alert
      :model-value="!error && Object.keys(saveErrors).length > 0"
      color="error"
      class="mb-3"
    >
      {{ $t('vpn.generator.rejected') }}
    </v-alert>

    <v-form
      v-if="generator"
      id="peer-generator-form"
      @submit.prevent="store.saveGeneratedPeer()"
    >
      <v-alert
        v-if="generator.saved"
        color="success"
        class="mb-3"
        role="status"
      >
        {{
          generator.mode === 'device' && !generator.form.storePrivkey
            ? $t('vpn.generator.saved_key_not_stored')
            : $t('vpn.generator.saved')
        }}
      </v-alert>

      <v-tabs
        v-if="!generator.review"
        v-model="tab"
        class="mb-3"
      >
        <v-tab
          v-for="({ mode, title }, index) in modes"
          :key="mode"
          :value="index"
          :text="title"
          :disabled="generator.saved && generator.mode !== mode"
        />
      </v-tabs>
      <p
        v-if="!generator.review"
        class="text-medium-emphasis"
      >
        {{ $t(`vpn.generator.modes.${generator.mode}.description`) }}
      </p>

      <v-row>
        <v-col cols="6">
          <SelectField
            id="peer-instance"
            :model-value="generator.form.instance"
            :label="$t('vpn.generator.fields.instance.label')"
            :help="$t('vpn.generator.fields.instance.help')"
            :placeholder="$t('vpn.generator.fields.instance.placeholder')"
            :options="generator.instances"
            :error="errors.servers"
            @update:model-value="store.selectInstance($event)"
          />
        </v-col>
        <v-col cols="6">
          <TextField
            id="peer-name"
            v-model="generator.form.name"
            :label="$t('vpn.generator.fields.name.label')"
            :help="$t('vpn.generator.fields.name.help')"
            :readonly="generator.review || generator.saved"
            :error="errors.name"
            :required="checks.required.value.includes('name')"
          />
        </v-col>
      </v-row>

      <template v-if="!generator.review">
        <fieldset :disabled="generator.saved || busy">
          <legend class="text-body-large font-weight-semibold border-b pb-1 mb-3">
            {{ $t('vpn.generator.sections.tunnel') }}
          </legend>
          <v-row v-if="generator.mode === 'device'">
            <v-col cols="6">
              <IpField
                id="peer-address"
                v-model:invalid="invalid.address"
                :model-value="generator.form.address"
                :label="$t('vpn.generator.fields.address.label')"
                :help="$t('vpn.generator.fields.address.help')"
                :placeholder="examples.tunnel"
                multiple
                subnets
                :offer-any="false"
                :error="errors.address"
                @update:model-value="store.setTunnelAddresses({ address: $event })"
              />
            </v-col>
            <v-col cols="6">
              <IpField
                id="peer-dns"
                v-model="generator.form.peerDns"
                v-model:invalid="invalid.dns"
                :label="$t('vpn.generator.fields.dns.label')"
                :help="$t('vpn.generator.fields.dns.help')"
                multiple
              />
            </v-col>
            <v-col cols="12">
              <IpField
                id="peer-allowed-ips"
                v-model="generator.form.allowedIps"
                v-model:invalid="invalid.allowedIps"
                :label="$t('vpn.generator.fields.allowed_ips.label')"
                :help="$t('vpn.generator.fields.allowed_ips.help')"
                multiple
                subnets
              />
            </v-col>
          </v-row>
          <v-row v-else>
            <v-col cols="6">
              <IpField
                id="peer-address"
                v-model:invalid="invalid.address"
                :model-value="generator.form.address"
                :label="$t('vpn.generator.fields.their_address.label')"
                :help="$t('vpn.generator.fields.their_address.help')"
                :placeholder="examples.tunnel"
                multiple
                subnets
                :offer-any="false"
                @update:model-value="store.setTunnelAddresses({ address: $event })"
              />
            </v-col>
            <v-col cols="6">
              <IpField
                id="peer-networks"
                v-model:invalid="invalid.networks"
                :model-value="generator.form.networks"
                :label="$t('vpn.generator.fields.networks.label')"
                :help="$t('vpn.generator.fields.networks.help')"
                :placeholder="examples.network"
                multiple
                subnets
                :offer-any="false"
                @update:model-value="store.setTunnelAddresses({ networks: $event })"
              />
            </v-col>
            <v-col cols="12">
              <IpField
                id="peer-accepted-ips"
                v-model="generator.form.acceptedIps"
                v-model:invalid="invalid.acceptedIps"
                :label="$t('vpn.generator.fields.accepted_ips.label')"
                :help="$t('vpn.generator.fields.accepted_ips.help')"
                multiple
                subnets
                :error="errors.acceptedIps"
              />
            </v-col>
            <v-col cols="12">
              <IpField
                id="peer-routed-ips"
                v-model="generator.form.routedIps"
                v-model:invalid="invalid.routedIps"
                :label="$t('vpn.generator.fields.routed_ips.label')"
                :help="$t('vpn.generator.fields.routed_ips.help')"
                multiple
                subnets
              />
            </v-col>
          </v-row>
        </fieldset>

        <fieldset :disabled="generator.saved || busy">
          <legend class="text-body-large font-weight-semibold border-b pb-1 mb-3">
            {{ $t('vpn.generator.sections.endpoints') }}
          </legend>
          <v-row>
            <v-col cols="8">
              <IpField
                id="peer-endpoint"
                v-model="generator.form.endpointHost"
                v-model:invalid="invalid.endpoint"
                :label="$t('vpn.generator.fields.endpoint.label')"
                :help="$t('vpn.generator.fields.endpoint.help')"
                :placeholder="examples.host"
                hostnames
                :error="errors.endpoint"
              />
            </v-col>
            <v-col cols="3">
              <TextField
                id="peer-endpoint-port"
                v-model="generator.form.endpointPort"
                :label="$t('vpn.generator.fields.port.label')"
                inputmode="numeric"
                :placeholder="examples.port"
              />
            </v-col>
          </v-row>
          <p
            v-if="generator.form.instance && !generator.server.port && !busy"
            class="text-body-small text-warning"
          >
            {{ $t('vpn.generator.no_listen_port') }}
          </p>
          <v-row v-if="generator.mode === 'peer'">
            <v-col cols="8">
              <IpField
                id="peer-their-host"
                v-model="generator.form.theirHost"
                v-model:invalid="invalid.theirHost"
                :label="$t('vpn.generator.fields.their_host.label')"
                :help="$t('vpn.generator.fields.their_host.help')"
                hostnames
                :error="errors.serveraddress"
              />
            </v-col>
            <v-col cols="3">
              <TextField
                id="peer-their-port"
                v-model="generator.form.theirPort"
                :label="$t('vpn.generator.fields.port.label')"
                inputmode="numeric"
                :placeholder="examples.port"
                :error="errors.serverport"
              />
            </v-col>
          </v-row>
        </fieldset>

        <fieldset :disabled="generator.saved || busy">
          <legend class="text-body-large font-weight-semibold border-b pb-1 mb-3">
            {{ $t('vpn.generator.sections.keys') }}
          </legend>
          <div class="key-width">
            <template v-if="generator.mode === 'device'">
              <TextField
                id="peer-privkey"
                v-model="generator.form.privkey"
                :label="$t('vpn.generator.fields.privkey.label')"
                :placeholder="$t('vpn.generator.fields.privkey.placeholder')"
                :help="$t('vpn.generator.fields.privkey.help')"
                readonly
                :error="errors.privkey"
              >
                <template #append>
                  <v-btn
                    variant="outlined"
                    :aria-label="$t('vpn.generate.new_keypair')"
                    :title="$t('vpn.generate.new_keypair')"
                    @click="store.generatePeerKeys()"
                  >
                    <v-icon
                      :icon="mdiCog"
                      aria-hidden="true"
                    />
                  </v-btn>
                </template>
              </TextField>
              <TextField
                id="peer-pubkey"
                v-model="generator.form.pubkey"
                :label="$t('vpn.generator.fields.pubkey.label')"
                :help="$t('vpn.generator.fields.pubkey.help')"
                readonly
                :error="errors.pubkey"
                :required="checks.required.value.includes('pubkey')"
              />
            </template>
            <TextField
              v-else
              id="peer-their-pubkey"
              v-model="generator.form.theirPubkey"
              :label="$t('vpn.generator.fields.their_pubkey.label')"
              :help="$t('vpn.generator.fields.their_pubkey.help')"
              :error="errors.pubkey"
              :required="checks.required.value.includes('pubkey')"
            />
            <TextField
              id="peer-psk"
              v-model="generator.form.psk"
              :label="$t('vpn.generator.fields.psk.label')"
              :help="$t('vpn.generator.fields.psk.help')"
              :error="errors.psk"
            >
              <template #append>
                <v-btn
                  variant="outlined"
                  :aria-label="$t('vpn.generate.new_psk')"
                  :title="$t('vpn.generate.new_psk')"
                  @click="store.generatePeerPsk()"
                >
                  <v-icon
                    :icon="mdiCog"
                    aria-hidden="true"
                  />
                </v-btn>
              </template>
            </TextField>
          </div>
          <div class="number-width">
            <TextField
              id="peer-keepalive"
              v-model="generator.form.keepalive"
              :label="$t('vpn.generator.fields.keepalive.label')"
              :help="$t('vpn.generator.fields.keepalive.help')"
              inputmode="numeric"
              :error="errors.keepalive"
            />
          </div>
          <CheckField
            v-if="generator.mode === 'device'"
            id="peer-store-privkey"
            v-model="generator.form.storePrivkey"
            :label="$t('vpn.generator.fields.store_privkey.label')"
            :help="$t('vpn.generator.fields.store_privkey.help')"
          />
        </fieldset>
      </template>

      <template v-if="generator.form.instance">
        <div class="d-flex align-center justify-space-between ga-3 mb-2">
          <label
            for="peer-config"
            class="text-body-medium font-weight-medium"
            >{{ $t(`vpn.generator.config_label.${generator.mode}`) }}</label
          >
          <div class="d-flex align-center ga-2">
            <span
              class="text-body-small"
              role="status"
            >
              <template v-if="copied === 'yes'">{{ $t('vpn.generator.copied') }}</template>
              <template v-else-if="copied === 'failed'">{{
                $t('vpn.generator.copy_failed')
              }}</template>
            </span>
            <v-btn
              color="primary"
              variant="outlined"
              size="small"
              :disabled="busy"
              @click="copy"
            >
              {{ $t('vpn.generator.copy') }}
            </v-btn>
          </div>
        </div>
        <v-textarea
          id="peer-config"
          :model-value="peerConfig"
          class="text-mono text-body-small mb-3"
          :rows="generator.mode === 'device' ? 11 : 6"
          readonly
        />
        <p
          v-if="generator.mode === 'device' && !complete && !busy"
          class="text-medium-emphasis"
        >
          {{ $t('vpn.generator.qr_needs') }}
        </p>
        <img
          v-else-if="qr"
          :src="qr"
          :alt="$t('vpn.generator.qr_alt')"
          class="d-block mx-auto"
          width="256"
          height="256"
        />
      </template>
    </v-form>

    <template #footer>
      <v-btn
        variant="outlined"
        @click="store.closeGenerator()"
      >
        {{ generator?.review || generator?.saved ? $t('common.close') : $t('common.cancel') }}
      </v-btn>
      <DisabledHint
        v-if="generator && !generator.review && !generator.saved"
        :hint="checks.invalid.value ? $t('app.form.invalid_hint') : undefined"
      >
        <v-btn
          type="submit"
          form="peer-generator-form"
          color="primary"
          variant="flat"
          :disabled="
            busy ||
            !generator.form.instance ||
            hasInvalid ||
            needsKeys ||
            checks.invalid.value ||
            checks.pending.value
          "
        >
          {{ $t('vpn.generator.save') }}
        </v-btn>
      </DisabledHint>
    </template>
  </AppDialog>
</template>

<style scoped>
/* CSS kept, as asked in review: widths belong here, not in props. */
/* A WireGuard key is 44 characters. */
.key-width {
  max-width: 31rem;
}
.number-width {
  max-width: 9rem;
}
</style>
