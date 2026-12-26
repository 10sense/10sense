<script setup lang="ts">
import { computed, onMounted } from 'vue'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import DeniedNotice from '@/features/app/components/DeniedNotice.vue'
import Notice from '@/features/app/components/Notice.vue'
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'
import { policyAction, useUnboundQueriesStore, type DnsQuery } from '../stores/unboundQueries'

/** Allows or blocks a query's domain in one of the blocklist policies. */
const props = defineProps<{ query: DnsQuery }>()
const store = useUnboundQueriesStore()
useLoadFailure(() => store.policies.error)

const policies = computed(() => store.policies.data ?? [])
const choices = computed(() =>
  policies.value.map((policy) => ({ policy, action: policyAction(props.query, policy) }))
)
onMounted(() => void store.policies.load())
</script>

<template>
  <SectionCard
    :title="$t('reporting.unbound.quick_action.title')"
    :description="
      policies.length === 0
        ? undefined
        : query.action === 'Block'
          ? $t('reporting.unbound.quick_action.allow_text')
          : $t('reporting.unbound.quick_action.block_text')
    "
  >
    <template #notice>
      <ActionError :action="store.setDomain" />
      <Notice
        v-if="query.blocklist"
        variant="secondary"
        >{{ $t('reporting.unbound.quick_action.match', { blocklist: query.blocklist }) }}</Notice
      >
      <DeniedNotice
        v-if="store.policies.denied"
        :error="store.policies.error"
      />
      <v-skeleton-loader
        v-else-if="store.policies.loading && !store.policies.data"
        class="d-block mb-3"
        :width="60"
        aria-hidden="true"
        type="text"
      />
      <div v-else-if="store.policies.data && policies.length === 0">
        <p class="mb-2">{{ $t('reporting.unbound.quick_action.none') }}</p>
        <v-btn
          variant="tonal"
          size="small"
          to="/services/unbound/blocklists"
        >
          {{ $t('reporting.unbound.quick_action.go') }}
        </v-btn>
      </div>
    </template>
    <template
      v-if="policies.length > 0"
      #info
    >
      <v-table class="mb-3">
        <caption class="d-sr-only">
          {{
            $t('reporting.unbound.quick_action.title')
          }}
        </caption>
        <thead>
          <tr>
            <th scope="col">{{ $t('reporting.unbound.quick_action.policy') }}</th>
            <th scope="col">{{ $t('reporting.unbound.quick_action.source_nets') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="policy in policies"
            :key="policy.id"
          >
            <th
              scope="row"
              class="font-weight-regular"
            >
              {{
                policy.id === query.policyId
                  ? $t('reporting.unbound.quick_action.matched', { policy: policy.name })
                  : policy.name
              }}
            </th>
            <td class="text-break">
              <div
                v-for="net in policy.sourceNets"
                :key="net"
              >
                <IpAddressLabel
                  :address="net"
                  :context="{ name: 'where-used' }"
                />
              </div>
              <template v-if="policy.sourceNets.length === 0">–</template>
            </td>
          </tr>
        </tbody>
      </v-table>
    </template>
    <template
      v-if="policies.length > 0"
      #actions
    >
      <v-btn
        v-for="{ policy, action } in choices"
        :key="policy.id"
        variant="outlined"
        size="small"
        :disabled="store.setDomain.busy"
        :loading="store.setDomain.running === policy.id"
        @click="store.setDomain.run(query.domain, policy, action)"
      >
        {{
          action === 'allow'
            ? $t('reporting.unbound.quick_action.allow', { policy: policy.name })
            : $t('reporting.unbound.quick_action.block', { policy: policy.name })
        }}
      </v-btn>
    </template>
  </SectionCard>
</template>
