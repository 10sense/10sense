<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import QRCode from 'qrcode'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faGear } from '@fortawesome/free-solid-svg-icons'
import { BAlert, BButton, BForm, BFormTextarea, BModal, BTab, BTabs } from 'bootstrap-vue-next'
import DisabledHint from '@/features/app/components/DisabledHint.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import IpField from '@/features/app/components/form/IpField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useRemoteChecks } from '@/features/app/composables/useRemoteChecks'
import { endpointOf, usePeerGeneratorStore, type PeerMode } from '../stores/peerGenerator'
import { useTranslation } from 'i18next-vue'
import { useMessage } from '@/lib/useMessage'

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
  <BModal
    :model-value="open"
    :title="generator?.review ? $t('vpn.generator.title_review') : $t('vpn.generator.title')"
    teleport-to="body"
    size="lg"
    scrollable
    @update:model-value="!$event && open && store.closeGenerator()"
  >
    <p
      v-if="!generator && busy"
      class="text-body-secondary"
      role="status"
    >
      {{ $t('common.loading') }}
    </p>
    <!-- bootstrap-vue-next 1.5.0 bug: BAlert always sets tabindex="0" (an extra tab stop on a non-interactive element). -->
    <BAlert
      :model-value="!!error"
      variant="danger"
    >
      {{ render(error) }}
    </BAlert>
    <BAlert
      :model-value="!error && Object.keys(saveErrors).length > 0"
      variant="danger"
    >
      {{ $t('vpn.generator.rejected') }}
    </BAlert>

    <BForm
      v-if="generator"
      id="peer-generator-form"
      novalidate
      @submit.prevent="store.saveGeneratedPeer()"
    >
      <div
        v-if="generator.saved"
        class="alert alert-success"
        role="status"
      >
        {{
          generator.mode === 'device' && !generator.form.storePrivkey
            ? $t('vpn.generator.saved_key_not_stored')
            : $t('vpn.generator.saved')
        }}
      </div>

      <BTabs
        v-if="!generator.review"
        v-model:index="tab"
        class="mb-3"
        no-fade
      >
        <BTab
          v-for="{ mode, title } in modes"
          :key="mode"
          :title="title"
          :disabled="generator.saved && generator.mode !== mode"
        />
      </BTabs>
      <p
        v-if="!generator.review"
        class="text-body-secondary"
      >
        {{ $t(`vpn.generator.modes.${generator.mode}.description`) }}
      </p>

      <div class="row">
        <div class="col-sm-6">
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
        </div>
        <div class="col-sm-6">
          <TextField
            id="peer-name"
            v-model="generator.form.name"
            :label="$t('vpn.generator.fields.name.label')"
            :help="$t('vpn.generator.fields.name.help')"
            :readonly="generator.review || generator.saved"
            :error="errors.name"
            :required="checks.required.value.includes('name')"
          />
        </div>
      </div>

      <template v-if="!generator.review">
        <fieldset :disabled="generator.saved || busy">
          <legend class="fs-6 fw-semibold border-bottom pb-1 mb-3">
            {{ $t('vpn.generator.sections.tunnel') }}
          </legend>
          <div
            v-if="generator.mode === 'device'"
            class="row"
          >
            <div class="col-lg-6">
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
            </div>
            <div class="col-lg-6">
              <IpField
                id="peer-dns"
                v-model="generator.form.peerDns"
                v-model:invalid="invalid.dns"
                :label="$t('vpn.generator.fields.dns.label')"
                :help="$t('vpn.generator.fields.dns.help')"
                multiple
              />
            </div>
            <div class="col-12">
              <IpField
                id="peer-allowed-ips"
                v-model="generator.form.allowedIps"
                v-model:invalid="invalid.allowedIps"
                :label="$t('vpn.generator.fields.allowed_ips.label')"
                :help="$t('vpn.generator.fields.allowed_ips.help')"
                multiple
                subnets
              />
            </div>
          </div>
          <div
            v-else
            class="row"
          >
            <div class="col-lg-6">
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
            </div>
            <div class="col-lg-6">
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
            </div>
            <div class="col-12">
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
            </div>
            <div class="col-12">
              <IpField
                id="peer-routed-ips"
                v-model="generator.form.routedIps"
                v-model:invalid="invalid.routedIps"
                :label="$t('vpn.generator.fields.routed_ips.label')"
                :help="$t('vpn.generator.fields.routed_ips.help')"
                multiple
                subnets
              />
            </div>
          </div>
        </fieldset>

        <fieldset :disabled="generator.saved || busy">
          <legend class="fs-6 fw-semibold border-bottom pb-1 mb-3">
            {{ $t('vpn.generator.sections.endpoints') }}
          </legend>
          <div class="row">
            <div class="col-8">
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
            </div>
            <div class="col-4 col-sm-3">
              <TextField
                id="peer-endpoint-port"
                v-model="generator.form.endpointPort"
                :label="$t('vpn.generator.fields.port.label')"
                inputmode="numeric"
                :placeholder="examples.port"
              />
            </div>
          </div>
          <p
            v-if="generator.form.instance && !generator.server.port && !busy"
            class="small text-warning-emphasis"
          >
            {{ $t('vpn.generator.no_listen_port') }}
          </p>
          <div
            v-if="generator.mode === 'peer'"
            class="row"
          >
            <div class="col-8">
              <IpField
                id="peer-their-host"
                v-model="generator.form.theirHost"
                v-model:invalid="invalid.theirHost"
                :label="$t('vpn.generator.fields.their_host.label')"
                :help="$t('vpn.generator.fields.their_host.help')"
                hostnames
                :error="errors.serveraddress"
              />
            </div>
            <div class="col-4 col-sm-3">
              <TextField
                id="peer-their-port"
                v-model="generator.form.theirPort"
                :label="$t('vpn.generator.fields.port.label')"
                inputmode="numeric"
                :placeholder="examples.port"
                :error="errors.serverport"
              />
            </div>
          </div>
        </fieldset>

        <fieldset :disabled="generator.saved || busy">
          <legend class="fs-6 fw-semibold border-bottom pb-1 mb-3">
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
                  <BButton
                    variant="outline-secondary"
                    :aria-label="$t('vpn.generate.new_keypair')"
                    :title="$t('vpn.generate.new_keypair')"
                    @click="store.generatePeerKeys()"
                  >
                    <FontAwesomeIcon
                      :icon="faGear"
                      aria-hidden="true"
                    />
                  </BButton>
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
                <BButton
                  variant="outline-secondary"
                  :aria-label="$t('vpn.generate.new_psk')"
                  :title="$t('vpn.generate.new_psk')"
                  @click="store.generatePeerPsk()"
                >
                  <FontAwesomeIcon
                    :icon="faGear"
                    aria-hidden="true"
                  />
                </BButton>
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
        <div class="d-flex align-items-center justify-content-between gap-3 mb-2">
          <label
            for="peer-config"
            class="form-label mb-0"
            >{{ $t(`vpn.generator.config_label.${generator.mode}`) }}</label
          >
          <div class="d-flex align-items-center gap-2">
            <span
              class="small"
              role="status"
            >
              <template v-if="copied === 'yes'">{{ $t('vpn.generator.copied') }}</template>
              <template v-else-if="copied === 'failed'">{{
                $t('vpn.generator.copy_failed')
              }}</template>
            </span>
            <BButton
              variant="outline-primary"
              size="sm"
              :disabled="busy"
              @click="copy"
            >
              {{ $t('vpn.generator.copy') }}
            </BButton>
          </div>
        </div>
        <BFormTextarea
          id="peer-config"
          :model-value="peerConfig"
          class="font-monospace small mb-3"
          :rows="generator.mode === 'device' ? 11 : 6"
          readonly
        />
        <p
          v-if="generator.mode === 'device' && !complete && !busy"
          class="text-body-secondary"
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
    </BForm>

    <template #footer>
      <BButton
        variant="outline-secondary"
        @click="store.closeGenerator()"
      >
        {{ generator?.review || generator?.saved ? $t('common.close') : $t('common.cancel') }}
      </BButton>
      <DisabledHint
        v-if="generator && !generator.review && !generator.saved"
        :hint="checks.invalid.value ? $t('app.form.invalid_hint') : undefined"
      >
        <BButton
          type="submit"
          form="peer-generator-form"
          variant="primary"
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
        </BButton>
      </DisabledHint>
    </template>
  </BModal>
</template>

<style scoped>
/* A WireGuard key is 44 characters. */
.key-width {
  max-width: 31rem;
}
.number-width {
  max-width: 9rem;
}
</style>
