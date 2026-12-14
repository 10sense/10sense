<script setup lang="ts">
import { computed, onMounted } from 'vue'
import {
  BButton,
  BTableSimple,
  BTbody,
  BTd,
  BTh,
  BThead,
  BTr,
  BPlaceholder,
} from 'bootstrap-vue-next'
import SettingsCard from '@/features/settings/components/SettingsCard.vue'
import ActionError from '@/features/settings/components/common/ActionError.vue'
import Notice from '@/features/settings/components/common/Notice.vue'
import StateNotice from '@/features/settings/components/common/StateNotice.vue'
import { formatList } from '@/lib/format'
import { useMessage } from '@/lib/useMessage'
import { policyAction, useUnboundQueriesStore, type DnsQuery } from '../stores/unboundQueries'

/** Allows or blocks a query's domain in one of the blocklist policies. */
const props = defineProps<{ query: DnsQuery }>()
const store = useUnboundQueriesStore()
const { render } = useMessage()

const policies = computed(() => store.policies.data ?? [])
const choices = computed(() =>
  policies.value.map((policy) => ({ policy, action: policyAction(props.query, policy) }))
)
onMounted(() => void store.policies.load())
</script>

<template>
  <SettingsCard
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
      <StateNotice
        v-if="store.policies.error"
        state="error"
        :message="render(store.policies.error)"
        @retry="store.policies.load()"
      />
      <BPlaceholder
        v-else-if="!store.policies.data"
        class="d-block mb-3"
        animation="glow"
        :width="60"
        aria-hidden="true"
      />
      <div v-else-if="policies.length === 0">
        <p class="mb-2">{{ $t('reporting.unbound.quick_action.none') }}</p>
        <BButton
          variant="secondary"
          size="sm"
          to="/services/unbound/blocklists"
        >
          {{ $t('reporting.unbound.quick_action.go') }}
        </BButton>
      </div>
    </template>
    <template
      v-if="policies.length > 0"
      #info
    >
      <BTableSimple
        small
        responsive
        class="align-middle mb-3"
        :aria-label="$t('reporting.unbound.quick_action.title')"
      >
        <BThead>
          <BTr>
            <BTh scope="col">{{ $t('reporting.unbound.quick_action.policy') }}</BTh>
            <BTh scope="col">{{ $t('reporting.unbound.quick_action.source_nets') }}</BTh>
          </BTr>
        </BThead>
        <BTbody>
          <BTr
            v-for="policy in policies"
            :key="policy.id"
          >
            <BTh
              scope="row"
              class="fw-normal"
              >{{
                policy.id === query.policyId
                  ? $t('reporting.unbound.quick_action.matched', { policy: policy.name })
                  : policy.name
              }}</BTh
            >
            <BTd>{{ policy.sourceNets.length ? formatList(policy.sourceNets) : '–' }}</BTd>
          </BTr>
        </BTbody>
      </BTableSimple>
    </template>
    <template
      v-if="policies.length > 0"
      #actions
    >
      <BButton
        v-for="{ policy, action } in choices"
        :key="policy.id"
        variant="outline-secondary"
        size="sm"
        :disabled="store.setDomain.busy"
        :loading="store.setDomain.running === policy.id"
        :loading-text="$t('common.loading')"
        @click="store.setDomain.run(query.domain, policy, action)"
      >
        {{
          action === 'allow'
            ? $t('reporting.unbound.quick_action.allow', { policy: policy.name })
            : $t('reporting.unbound.quick_action.block', { policy: policy.name })
        }}
      </BButton>
    </template>
  </SettingsCard>
</template>
