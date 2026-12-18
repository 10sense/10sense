<script setup lang="ts">
import { severityColor } from '@/features/app/components/table/status'
import { computed, onMounted, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import { formatDateTime } from '@/lib/format'
import { useInterfacesStore } from '@/store/interfacesStore'
import { servicesPaths } from '../../paths'
import { useIdsAlertsStore } from '../stores/alerts'
import { useIdsRulesStore } from '../stores/rules'
import RuleActionForm from './RuleActionForm.vue'
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'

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
  (id) => {
    rules.save.clear()
    void alerts.detail.load(id)
  },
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

onMounted(() => {
  if (interfaces.list.empty === null) void interfaces.list.load()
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
  <DetailDrawer
    :loading="!alert && alerts.detail.loading"
    :title="$t('services.intrusion_detection.alerts.title_one')"
    :close-to="servicesPaths.idsAlerts"
  >
    <template v-if="alert && !alerts.detail.error">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">{{ alert.message }}</h2>
        <v-row
          tag="dl"
          dense
          class="mb-0"
        >
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.intrusion_detection.alerts.fields.timestamp') }}
            </dt>
            <dd class="mb-0">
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
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.intrusion_detection.alerts.fields.action') }}
            </dt>
            <dd class="mb-0">
              <v-status-chip
                :color="severityColor(alert.action === 'blocked' ? 'danger' : 'warning')"
                >{{ actionLabel(alert.action) }}</v-status-chip
              >
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.intrusion_detection.alerts.fields.alert_sid') }}
            </dt>
            <dd class="mb-0">
              <CopyableLabel>{{ alert.sid }}</CopyableLabel>
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.intrusion_detection.alerts.fields.proto') }}
            </dt>
            <dd class="mb-0">{{ alert.protocol || '–' }}</dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.intrusion_detection.alerts.fields.src_ip') }}
            </dt>
            <dd class="mb-0 text-break">
              <CopyableLabel v-if="alert.source">{{ alert.source }}</CopyableLabel>
              <template v-else>–</template>
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.intrusion_detection.alerts.fields.src_port') }}
            </dt>
            <dd class="mb-0">{{ alert.sourcePort || '–' }}</dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.intrusion_detection.alerts.fields.dest_ip') }}
            </dt>
            <dd class="mb-0 text-break">
              <CopyableLabel v-if="alert.destination">{{ alert.destination }}</CopyableLabel>
              <template v-else>–</template>
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.intrusion_detection.alerts.fields.dest_port') }}
            </dt>
            <dd class="mb-0">{{ alert.destinationPort || '–' }}</dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.intrusion_detection.alerts.fields.in_iface') }}
            </dt>
            <dd class="mb-0">{{ interfaceName || '–' }}</dd>
          </v-col>
          <v-col
            tag="div"
            cols="12"
            v-for="[label, value] in protocolFacts"
            :key="label"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">{{ label }}</dt>
            <dd class="mb-0 text-break">{{ value }}</dd>
          </v-col>
        </v-row>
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
          v-if="rule"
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
  </DetailDrawer>
</template>
