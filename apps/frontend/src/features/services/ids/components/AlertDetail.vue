<script setup lang="ts">
import { severityColor } from '@/features/app/components/table/status'
import { computed, onMounted, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import RouteDrawer from '@/features/app/components/RouteDrawer.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import DeniedNotice from '@/features/app/components/DeniedNotice.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import { formatDateTime } from '@/lib/format'
import { useInterfacesStore } from '@/store/interfacesStore'
import { servicesPaths } from '../../paths'
import { useIdsAlertsStore } from '../stores/alerts'
import { useIdsRulesStore, type RuleInfo } from '../stores/rules'
import RuleActionForm from './RuleActionForm.vue'
import { useFormChecks } from '@/features/app/composables/useFormChecks'
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'

/**
 * An alert, read-only, as upstream's Alert info; then the action of the rule
 * that raised it, which can be changed here, and the packet's payload.
 */
const props = defineProps<{ id: string }>()
const alerts = useIdsAlertsStore()
const rules = useIdsRulesStore()
const interfaces = useInterfacesStore()
const { t } = useTranslation()

watch(
  () => props.id,
  (id) => void alerts.detail.load(id),
  { immediate: true }
)

const alert = computed(() =>
  alerts.detail.data && alerts.detail.data.id === props.id ? alerts.detail.data : null
)
watch(
  () => alert.value?.sid,
  (sid) => {
    if (sid) void rules.info.load(sid)
  },
  { immediate: true }
)
const rule = computed(() =>
  alert.value && rules.info.data?.sid === alert.value.sid ? rules.info.data : null
)
/** The rule's state and action as edited; what the firewall has replaces them on each load. */
const draft = ref<Pick<RuleInfo, 'enabled' | 'action'> | null>(null)
watch(
  rule,
  (loaded) => (draft.value = loaded && { enabled: loaded.enabled, action: loaded.action }),
  { immediate: true }
)
// Provides `dirty` to the drawer.
useFormChecks({
  values: draft,
  saved: rule,
  validator: null,
  verify: () => undefined,
  validations: ref({}),
})

onMounted(() => {
  if (!interfaces.list.loaded) void interfaces.list.load()
})

const interfaceName = computed(() =>
  alert.value ? (interfaces.byDevice.get(alert.value.device)?.name ?? alert.value.device) : ''
)

/** What Suricata logged of HTTP and TLS, by upstream's labels; empty ones left out. */
const protocolFacts = computed(() => {
  const a = alert.value
  if (!a) return []
  return [
    [t('services.intrusion_detection.alerts.fields.http_hostname'), a.http.hostname],
    [t('services.intrusion_detection.alerts.fields.http_url'), a.http.url],
    [t('services.intrusion_detection.alerts.fields.http_user_agent'), a.http.http_user_agent],
    [t('services.intrusion_detection.alerts.fields.http_content_type'), a.http.http_content_type],
    [t('services.intrusion_detection.alerts.fields.tls_subject'), a.tls.subject],
    [t('services.intrusion_detection.alerts.fields.tls_issuer'), a.tls.issuerdn],
    [t('services.intrusion_detection.alerts.fields.tls_session_resumed'), a.tls.session_resumed],
    [t('services.intrusion_detection.alerts.fields.tls_fingerprint'), a.tls.fingerprint],
    [t('services.intrusion_detection.alerts.fields.tls_serial'), a.tls.serial],
    [t('services.intrusion_detection.alerts.fields.tls_version'), a.tls.version],
    [t('services.intrusion_detection.alerts.fields.tls_notbefore'), a.tls.notbefore],
    [t('services.intrusion_detection.alerts.fields.tls_notafter'), a.tls.notafter],
  ].filter((fact): fact is [string, string] => !!fact[1])
})

const actionLabel = (action: string) =>
  action === 'blocked'
    ? t('services.intrusion_detection.alerts.actions.blocked')
    : action === 'allowed'
      ? t('services.intrusion_detection.alerts.actions.allowed')
      : action

useLoadFailure(
  () => alerts.detail.error,
  () => alerts.detail.load(props.id)
)
</script>

<template>
  <RouteDrawer
    :loading="!alert && alerts.detail.loading"
    :title="$t('services.intrusion_detection.alerts.title_one')"
    :close-to="servicesPaths.idsAlerts"
    :saving="rules.save.busy"
  >
    <DeniedNotice
      v-if="alerts.detail.denied"
      :error="alerts.detail.error"
    />
    <template v-else-if="alert && !alerts.detail.error">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">{{ alert.message }}</h2>
        <FactList>
          <FactItem :label="$t('services.intrusion_detection.alerts.fields.timestamp')">
            <CopyableLabel
              v-if="alert.time"
              :content="formatDateTime(alert.time)"
              ><RelativeTime :time="alert.time"
            /></CopyableLabel>
            <span
              v-else
              class="text-disabled"
              >–</span
            >
          </FactItem>
          <FactItem :label="$t('services.intrusion_detection.alerts.fields.action')">
            <v-status-chip
              :color="severityColor(alert.action === 'blocked' ? 'danger' : 'warning')"
              >{{ actionLabel(alert.action) }}</v-status-chip
            >
          </FactItem>
          <FactItem :label="$t('services.intrusion_detection.alerts.fields.alert_sid')">
            <CopyableLabel>{{ alert.sid }}</CopyableLabel>
          </FactItem>
          <FactItem :label="$t('services.intrusion_detection.alerts.fields.proto')">{{
            alert.protocol || '–'
          }}</FactItem>
          <FactItem :label="$t('services.intrusion_detection.alerts.fields.src_ip')">
            <IpAddressLabel
              v-if="alert.source"
              :address="alert.source"
              :context="{ name: 'ids-alert' }"
            />
            <template v-else>–</template>
          </FactItem>
          <FactItem :label="$t('services.intrusion_detection.alerts.fields.src_port')">{{
            alert.sourcePort || '–'
          }}</FactItem>
          <FactItem :label="$t('services.intrusion_detection.alerts.fields.dest_ip')">
            <IpAddressLabel
              v-if="alert.destination"
              :address="alert.destination"
              :context="{ name: 'ids-alert' }"
            />
            <template v-else>–</template>
          </FactItem>
          <FactItem :label="$t('services.intrusion_detection.alerts.fields.dest_port')">{{
            alert.destinationPort || '–'
          }}</FactItem>
          <FactItem :label="$t('services.intrusion_detection.alerts.fields.in_iface')">{{
            interfaceName || '–'
          }}</FactItem>
          <FactItem
            v-for="[label, value] in protocolFacts"
            :key="label"
            :label="label"
            wide
          >
            {{ value }}
          </FactItem>
        </FactList>
      </section>

      <section
        class="border rounded pa-4 mb-3"
        aria-labelledby="ids-alert-action-heading"
      >
        <h2
          id="ids-alert-action-heading"
          class="text-body-large font-weight-semibold mb-1"
        >
          {{ $t('services.intrusion_detection.alerts.configured_action') }}
        </h2>
        <p class="text-body-small text-medium-emphasis">
          {{ $t('services.intrusion_detection.alerts.after_apply') }}
        </p>
        <RuleActionForm
          v-if="rule && draft"
          v-model:enabled="draft.enabled"
          v-model:action="draft.action"
          :rule="rule"
          id-prefix="ids-alert-rule"
        />
        <p
          v-else-if="!rules.info.loading"
          class="text-body-small text-medium-emphasis mb-0"
        >
          {{ $t('services.intrusion_detection.alerts.rule_not_installed') }}
        </p>
      </section>

      <section
        v-if="alert.payload"
        class="border rounded pa-4 mb-3"
        aria-labelledby="ids-alert-payload-heading"
      >
        <h2
          id="ids-alert-payload-heading"
          class="text-body-large font-weight-semibold mb-3"
        >
          {{ $t('services.intrusion_detection.alerts.payload') }}
        </h2>
        <pre class="text-body-small mb-0"><code>{{ alert.payload }}</code></pre>
      </section>
    </template>
    <StateNotice
      v-else-if="!alerts.detail.error && !alerts.detail.loading"
      state="empty"
      :message="$t('services.intrusion_detection.alerts.gone')"
    />
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </RouteDrawer>
</template>
