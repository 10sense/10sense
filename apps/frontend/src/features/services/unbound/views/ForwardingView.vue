<script setup lang="ts">
import { computed, onMounted } from 'vue'
import FormFields from '@/features/app/components/form/FormFields.vue'
import type { SettingsModel } from '@/features/app/components/form/settingsLayout'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import { formatList } from '@/lib/format'
import TabPage from '@/features/app/components/TabPage.vue'
import { servicesPaths } from '../../paths'
import ServerTable from '../components/ServerTable.vue'
import UnboundGate from '../components/UnboundGate.vue'
import { forwardingFields } from '../fields'
import { useUnboundServersStore } from '../stores/servers'
import { useUnboundSettingsStore } from '../stores/settings'

/**
 * Query forwarding: whether to use the system's nameservers, then the servers,
 * plain and DNS over TLS in one list (upstream's two pages over one model).
 */
const { list } = useUnboundServersStore()
const settings = useUnboundSettingsStore()
const form = settings.forwarding

onMounted(() => {
  void form.load()
  void list.load()
})

/** The system nameservers are listed whether or not the switch forwards to them. */
onMounted(() => void settings.nameservers.load())
const nameservers = computed(() => settings.nameservers.data)

const model: SettingsModel = { fields: forwardingFields, textBase: 'services.unbound.forwarding' }
</script>

<template>
  <TabPage>
    <UnboundGate />
    <SettingsForm
      :form="form"
      id-prefix="unbound-forwarding"
      :model="model"
    >
      <h2
        id="unbound-forwarding-title"
        class="text-title-medium"
      >
        {{ $t('services.unbound.forwarding.sections.forwarding') }}
      </h2>

      <section
        class="border rounded pa-4 mb-3"
        aria-labelledby="unbound-forwarding-title"
      >
        <v-row>
          <v-col
            cols="12"
            sm="6"
          >
            <FormFields />
          </v-col>
          <v-col
            cols="12"
            sm="6"
            class="text-right"
            v-if="settings.nameservers.error || nameservers"
          >
            <LoadErrorNotice :error="settings.nameservers.error">
              <span
                v-if="nameservers?.length"
                variant="secondary"
                class="text-medium-emphasis text-body-medium"
              >
                {{
                  $t('services.unbound.forwarding.nameservers', { list: formatList(nameservers) })
                }}
              </span>
              <span
                v-else
                variant="warning"
              >
                {{ $t('services.unbound.forwarding.no_nameservers') }}
              </span>
            </LoadErrorNotice>
          </v-col>
        </v-row>
      </section>
    </SettingsForm>
    <h2 class="text-title-large mt-4 mb-2">
      {{ $t('services.unbound.forwarding.sections.servers') }}
    </h2>
    <ServerTable
      :list="list"
      :path="servicesPaths.unboundForwarding"
    >
      <template #notice>
        <p class="text-medium-emphasis mt-3 mb-0">{{ $t('services.unbound.servers.notice') }}</p>
      </template>
    </ServerTable>
  </TabPage>
</template>
