<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'
import { formatBytes, formatDuration, formatNumber } from '@/lib/format'
import { firewallPaths } from '../../paths'
import { endpointText } from '../connection'
import { useSessionsStore } from '../stores/sessions'

type Field =
  | 'dir'
  | 'proto'
  | 'source'
  | 'gateway'
  | 'destination'
  | 'state'
  | 'age'
  | 'expire'
  | 'pkts'
  | 'bytes'
  | 'avg'
  | 'rule'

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

/** The fields, in upstream's column order. */
const facts = computed(() => {
  const row = session.value
  if (!row) return []
  const fields: [key: Field, value: string][] = [
    ['dir', t(`firewall.direction.${row.dir === 'in' ? 'in' : 'out'}`)],
    ['proto', row.proto],
    ['source', endpointText(row.source)],
    ['gateway', endpointText(row.gateway)],
    ['destination', endpointText(row.destination)],
    ['state', row.state],
    ['age', formatDuration(row.age)],
    ['expire', formatDuration(row.expire)],
    ['pkts', formatNumber(row.pkts)],
    ['bytes', formatBytes(row.bytes)],
    ['avg', t('firewall.diagnostics.sessions.detail.rate', { bytes: formatBytes(row.avg) })],
    ['rule', row.rule.descr],
  ]
  return fields
})

// Back to the list as it was: its rule is in the query.
const closeTo = computed(
  () => router.resolve({ path: firewallPaths.diagnosticsSessions, query: route.query }).fullPath
)
</script>

<template>
  <DetailDrawer
    :loading="!session && store.sessions.loading"
    :title="t('firewall.diagnostics.sessions.detail.title')"
    :close-to="closeTo"
  >
    <section
      v-if="session"
      class="border rounded pa-4 mb-3"
    >
      <h2 class="text-title-large font-weight-semibold text-break mb-3">
        {{
          t('firewall.diagnostics.sessions.detail.heading', {
            source: endpointText(session.source),
            destination: endpointText(session.destination),
          })
        }}
      </h2>
      <FactList>
        <FactItem
          v-for="[key, value] in facts"
          :key="key"
          :label="t(`firewall.diagnostics.sessions.detail.fields.${key}`)"
          :empty="!value"
        >
          <span class="text-break">{{ value }}</span>
        </FactItem>
      </FactList>
    </section>
    <StateNotice
      v-else-if="!store.sessions.loading"
      state="empty"
      :message="t('firewall.diagnostics.sessions.detail.gone')"
    />
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
