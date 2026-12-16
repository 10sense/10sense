<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { BAlert, BForm, BFormTextarea, BModal } from 'bootstrap-vue-next'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useConfigImportStore } from '../stores/configImport'
import {
  ConfigError,
  parseWireguardConfig,
  routesEverything,
  type ParsedConfig,
} from '../wireguardConfig'
import { formatList } from '@/lib/format'
import type { Message } from '@shared/i18n/message'
import { useMessage } from '@/lib/useMessage'

const { render } = useMessage()

/** Creates a WireGuard instance and its peers from a pasted configuration. */
const open = defineModel<boolean>({ required: true })

const store = useConfigImportStore()
const { importing, importError } = storeToRefs(store)

const text = ref('')
const name = ref('')
const disableRoutes = ref(false)

const parsed = computed<{ config?: ParsedConfig; error?: Message }>(() => {
  if (!text.value.trim()) return {}
  try {
    return { config: parseWireguardConfig(text.value) }
  } catch (error) {
    if (error instanceof ConfigError) return { error: error.reason }
    throw error
  }
})

watch(
  () => parsed.value.config,
  (config) => {
    if (config) disableRoutes.value = config.noRoutes || routesEverything(config)
  }
)

// Don't keep key material around.
watch(open, () => {
  text.value = ''
  name.value = ''
  store.importError = null
})

async function create() {
  const { config } = parsed.value
  if (!config) return
  if (await store.importConfig(name.value.trim(), config, disableRoutes.value)) open.value = false
}
</script>

<template>
  <BModal
    v-model="open"
    :title="$t('vpn.paste.title')"
    teleport-to="body"
    size="lg"
    scrollable
  >
    <!-- bootstrap-vue-next 1.5.0 bug: BAlert always sets tabindex="0" (an extra tab stop on a non-interactive element). -->
    <BAlert
      :model-value="!!importError"
      variant="danger"
    >
      {{ render(importError) }}
    </BAlert>
    <BForm
      id="paste-instance-form"
      novalidate
      @submit.prevent="create"
    >
      <label
        for="paste-config"
        class="text-body-medium font-weight-medium d-block mb-1"
        >{{ $t('vpn.paste.configuration') }}</label
      >
      <BFormTextarea
        id="paste-config"
        v-model="text"
        class="text-mono text-body-small mb-3"
        rows="11"
        :placeholder="'[Interface]\nPrivateKey = …\n\n[Peer]\nPublicKey = …'"
        :state="parsed.error ? false : null"
        :aria-describedby="parsed.error ? 'paste-config-error' : undefined"
        spellcheck="false"
        autocomplete="off"
      />
      <div
        v-if="parsed.error"
        id="paste-config-error"
        class="text-error text-body-small mb-3"
        role="status"
      >
        {{ render(parsed.error) }}
      </div>

      <template v-if="parsed.config">
        <p role="status">
          {{
            parsed.config.address.length
              ? $t('vpn.paste.summary_with_addresses', {
                  addresses: formatList(parsed.config.address),
                  peers: parsed.config.peers.length,
                })
              : $t('vpn.paste.summary', { peers: parsed.config.peers.length })
          }}
        </p>
        <v-alert
          v-if="parsed.config.ignored.length"
          color="warning"
          role="note"
          class="mb-3"
        >
          {{ $t('vpn.paste.not_imported') }}
          <ul class="mb-0">
            <li
              v-for="(entry, i) in parsed.config.ignored"
              :key="i"
            >
              {{ render(entry) }}
            </li>
          </ul>
        </v-alert>
        <TextField
          id="paste-name"
          v-model="name"
          :label="$t('vpn.paste.name.label')"
          :help="$t('vpn.paste.name.help')"
        />
        <CheckField
          id="paste-disable-routes"
          v-model="disableRoutes"
          :label="$t('vpn.wireguard_instance.fields.disableroutes.label')"
          :help="$t('vpn.wireguard_instance.fields.disableroutes.help')"
        />
        <p
          v-if="routesEverything(parsed.config)"
          class="text-body-small text-medium-emphasis"
        >
          {{ $t('vpn.paste.routes_everything') }}
        </p>
      </template>
    </BForm>

    <template #footer>
      <v-btn
        variant="outlined"
        @click="open = false"
      >
        {{ $t('common.cancel') }}
      </v-btn>
      <v-btn
        type="submit"
        form="paste-instance-form"
        color="primary"
        variant="flat"
        :disabled="importing || !parsed.config || !name.trim()"
      >
        {{ importing ? $t('vpn.paste.creating') : $t('vpn.paste.create') }}
      </v-btn>
    </template>
  </BModal>
</template>
