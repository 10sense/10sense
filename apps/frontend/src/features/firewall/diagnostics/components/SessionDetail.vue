<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import RecordDrawer from '@/features/app/components/record/RecordDrawer.vue'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'
import { formatBytes, formatDuration, formatNumber } from '@/lib/format'
import { firewallPaths, ruleEditPath, sessionRulePath } from '../../paths'
import { endpointText } from '../connection'
import { useSessionsStore } from '../stores/sessions'
/**
 * A session, as pftop shows it: every field, the hidden columns' too. pftop
 * has no id, so the drawer finds it among the rows shown by its protocol,
 * direction and ends (`sessionId`); a session that ended, or is on another
 * page, isn't there. Read only: its state is States' business.
 */
const props = defineProps<{ id: string }>()
const store = useSessionsStore()
const route = useRoute()
const router = useRouter()
const { t } = useTranslation()

const session = computed(() => store.sessions.rows.find(({ id }) => id === props.id))

/**
 * Its rule, in Rules' drawer over the list: only a rule made here (see
 * `ruleEditPath`); pftop leaves the label out for some.
 */
const ruleTo = computed(() =>
  session.value && ruleEditPath(session.value.rule.label)
    ? router.resolve({
        path: sessionRulePath(props.id, session.value.rule.label),
        query: route.query,
      }).fullPath
    : undefined
)

// Back to the list as it was: its rule is in the query.
const closeTo = computed(
  () => router.resolve({ path: firewallPaths.diagnosticsSessions, query: route.query }).fullPath
)
</script>

<template>
  <RecordDrawer
    :title="t('firewall.diagnostics.sessions.detail.title')"
    :close-to="closeTo"
    :record="session"
    :loaded="store.sessions.loaded"
    :failed="!!store.sessions.error"
    :denied="store.sessions.denied"
    :loading="store.sessions.loading"
    :gone-text="t('firewall.diagnostics.sessions.detail.gone')"
  >
    <template #default="{ record: session }">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">
          {{
            t('firewall.diagnostics.sessions.detail.heading', {
              source: endpointText(session.source),
              destination: endpointText(session.destination),
            })
          }}
        </h2>
        <FactItem
          :label="t('firewall.diagnostics.sessions.detail.fields.source')"
          :empty="!endpointText(session.source)"
          class="mb-4"
        >
          <IpAddressLabel
            v-if="session.source"
            v-bind="session.source"
            :context="{ name: 'address' }"
          />
        </FactItem>
        <FactItem
          :label="t('firewall.diagnostics.sessions.detail.fields.destination')"
          :empty="!endpointText(session.destination)"
          class="mb-4"
        >
          <IpAddressLabel
            v-if="session.destination"
            v-bind="session.destination"
            :context="{ name: 'address' }"
          />
        </FactItem>
        <FactItem
          :label="t('firewall.diagnostics.sessions.detail.fields.gateway')"
          :empty="!endpointText(session.gateway)"
          class="mb-4"
        >
          <IpAddressLabel
            v-if="session.gateway"
            v-bind="session.gateway"
            :context="{ name: 'gateway' }"
          />
        </FactItem>
        <FactList>
          <FactItem
            :label="t('firewall.diagnostics.sessions.detail.fields.dir')"
            :empty="!t(`firewall.direction.${session.dir === 'in' ? 'in' : 'out'}`)"
          >
            <span class="text-break">{{
              t(`firewall.direction.${session.dir === 'in' ? 'in' : 'out'}`)
            }}</span>
          </FactItem>
          <FactItem
            :label="t('firewall.diagnostics.sessions.detail.fields.proto')"
            :empty="!session.proto"
          >
            <span class="text-break">{{ session.proto }}</span>
          </FactItem>

          <FactItem
            :label="t('firewall.diagnostics.sessions.detail.fields.state')"
            :empty="!session.state"
          >
            <span class="text-break">{{ session.state }}</span>
          </FactItem>
          <FactItem
            :label="t('firewall.diagnostics.sessions.detail.fields.age')"
            :empty="!formatDuration(session.age)"
          >
            <span class="text-break">{{ formatDuration(session.age) }}</span>
          </FactItem>
          <FactItem
            :label="t('firewall.diagnostics.sessions.detail.fields.expire')"
            :empty="!formatDuration(session.expire)"
          >
            <span class="text-break">{{ formatDuration(session.expire) }}</span>
          </FactItem>
          <FactItem
            :label="t('firewall.diagnostics.sessions.detail.fields.pkts')"
            :empty="!formatNumber(session.pkts)"
          >
            <span class="text-break">{{ formatNumber(session.pkts) }}</span>
          </FactItem>
          <FactItem
            :label="t('firewall.diagnostics.sessions.detail.fields.bytes')"
            :empty="!formatBytes(session.bytes)"
          >
            <span class="text-break">{{ formatBytes(session.bytes) }}</span>
          </FactItem>
          <FactItem
            :label="t('firewall.diagnostics.sessions.detail.fields.avg')"
            :empty="
              !t('firewall.diagnostics.sessions.detail.rate', { bytes: formatBytes(session.avg) })
            "
          >
            <span class="text-break">{{
              t('firewall.diagnostics.sessions.detail.rate', { bytes: formatBytes(session.avg) })
            }}</span>
          </FactItem>
          <FactItem
            :label="t('firewall.diagnostics.sessions.detail.fields.rule')"
            :empty="!session.rule.descr"
          >
            <span class="text-break">{{ session.rule.descr }}</span>
          </FactItem>
        </FactList>
        <!-- A disabled button gets no hover: the span holds the tooltip. -->
        <v-tooltip
          :text="t('firewall.diagnostics.sessions.detail.edit_rule_disabled')"
          :disabled="!!ruleTo"
          location="top"
        >
          <template #activator="{ props: tooltip }">
            <span
              v-bind="tooltip"
              class="d-inline-block mt-4"
            >
              <v-btn
                :to="ruleTo"
                :disabled="!ruleTo"
                :text="t('firewall.diagnostics.sessions.detail.edit_rule')"
              />
            </span>
          </template>
        </v-tooltip>
      </section>
    </template>
  </RecordDrawer>
</template>
