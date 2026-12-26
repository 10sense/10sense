<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import RecordDrawer from '@/features/app/components/record/RecordDrawer.vue'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'
import { firewallPaths, ruleEditPath } from '../../paths'
import { useLiveLogStore } from '../stores/liveLog'

/**
 * A filter log entry, as upstream's "Detailed rule info": every field by its
 * name, in order. A rule made here (its id a UUID) opens in Rules; the
 * firewall's own rules have no page of their own.
 */
const props = defineProps<{ id: string }>()
const store = useLiveLogStore()
const route = useRoute()
const router = useRouter()

const entry = computed(() => store.entries.find(({ id }) => id === props.id))

/** Upstream leaves these out: the field list, the host, and the id. */
const hidden = new Set(['__spec__', '__host__', '__digest__'])
const facts = computed(() =>
  Object.entries(entry.value?.fields ?? {})
    .filter(([key]) => !hidden.has(key))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]): [string, string] => {
      if (key !== 'interface') return [key, value]
      const name = store.interfaces.data?.[value]
      return [key, name ? `${name} (${value})` : value]
    })
)

/** What an address of the entry raises: its host name is there once Live View looked it up. */
const contextName = computed(() =>
  entry.value?.fields.action === 'pass' ? 'address' : 'blocked-connection'
)

const rule = computed(() => ruleEditPath(entry.value?.fields.rid ?? ''))

// Back to the list as it was: its filters are in the query.
const closeTo = computed(
  () => router.resolve({ path: firewallPaths.logFilesLive, query: route.query }).fullPath
)
</script>

<template>
  <RecordDrawer
    :title="$t('firewall.log_files.live.detail.title')"
    :close-to="closeTo"
    :record="entry"
    :loaded="store.loaded"
    :failed="!!store.error"
    :denied="store.denied"
    :gone-text="$t('firewall.log_files.live.detail.gone')"
  >
    <template #default="{ record: entry }">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">
          {{ entry.fields.label || entry.fields.action }}
        </h2>
        <FactList>
          <FactItem
            v-for="[key, value] in facts"
            :key="key"
            :label="key"
            :empty="!value"
          >
            <IpAddressLabel
              v-if="key === 'src' || key === 'dst'"
              :address="value"
              :context="addressContext(contextName, { hostname: store.hosts.names.get(value) })"
            />
            <span
              v-else
              class="text-break"
              >{{ value }}</span
            >
          </FactItem>
        </FactList>
      </section>
      <v-btn
        v-if="rule"
        :to="rule"
        :text="$t('firewall.log_files.live.detail.open_rule')"
      />
    </template>
  </RecordDrawer>
</template>
