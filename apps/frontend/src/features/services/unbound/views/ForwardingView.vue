<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import ModelFields from '@/features/app/components/form/ModelFields.vue'
import { fieldKey } from '@/features/app/composables/useFieldText'
import Notice from '@/features/app/components/Notice.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import { formatList } from '@/lib/format'
import ServicePage from '../../components/ServicePage.vue'
import { servicesPaths } from '../../paths'
import ServerTable from '../components/ServerTable.vue'
import UnboundGate from '../components/UnboundGate.vue'
import { forwardingFields } from '../fields'
import { useUnboundServiceStore } from '../stores/service'
import { useUnboundServersStore } from '../stores/servers'
import { useUnboundSettingsStore } from '../stores/settings'

/**
 * Query forwarding: whether to use the system's nameservers, then the servers,
 * plain and DNS over TLS in one list (upstream's two pages over one model).
 */
const { list } = useUnboundServersStore()
const settings = useUnboundSettingsStore()
const { apply, control: serviceControl } = useUnboundServiceStore()
const { t } = useTranslation()
const form = settings.forwarding

onMounted(() => {
  void form.load()
  void list.load()
})

/** The system nameservers are listed while the switch is on, also while it saves. */
const usesSystem = computed(() => form.form?.['forwarding.enabled'] === true)
watch(usesSystem, (on) => on && void settings.nameservers.load(), { immediate: true })
const nameservers = computed(() => settings.nameservers.data)

const error = computed(() => form.loadError ?? list.error)
const retry = () => Promise.all([form.load(), list.load()])
const fieldLabel = (field: string) => t(fieldKey('services.unbound.forwarding', field, 'label'))
</script>

<template>
  <ServicePage
    page="unbound"
    :control="serviceControl"
    :error="error"
    :retry="retry"
    :apply="apply"
  >
    <UnboundGate />
    <SettingsForm
      skeleton
      wide
      :form="form"
      id-prefix="unbound-forwarding"
      :field-label="fieldLabel"
    >
      <template #default="{ form: values, options, errors, required, valid }">
        <section
          class="border rounded pa-4 mb-3"
          aria-labelledby="unbound-forwarding-title"
        >
          <h2
            id="unbound-forwarding-title"
            class="text-body-large font-weight-semibold mb-3"
          >
            {{ $t('services.unbound.forwarding.sections.forwarding') }}
          </h2>
          <ModelFields
            :fields="forwardingFields"
            :values="values"
            :options="options"
            :errors="errors"
            :required="required"
            :valid="valid"
            id-prefix="unbound-forwarding"
            text-base="services.unbound.forwarding"
            @update="(key, value) => (values[key] = value)"
          />
          <template v-if="usesSystem && nameservers">
            <Notice
              v-if="nameservers.length > 0"
              variant="secondary"
            >
              {{ $t('services.unbound.forwarding.nameservers', { list: formatList(nameservers) }) }}
            </Notice>
            <Notice
              v-else
              variant="warning"
            >
              {{ $t('services.unbound.forwarding.no_nameservers') }}
            </Notice>
          </template>
        </section>
      </template>
    </SettingsForm>
    <h2 class="text-title-large font-weight-semibold mt-4 mb-2">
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
  </ServicePage>
</template>
