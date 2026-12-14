<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import RowCard from '@/features/app/components/table/RowCard.vue'
import { useRowCard } from '@/features/app/components/table/useRowCard'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RoutingPage from '../components/RoutingPage.vue'
import { useGatewayGroupsStore, type GatewayGroup } from '../stores/gatewayGroups'
import { useGatewayApplyStore } from '../stores/gatewayApply'
import { routingPaths } from '../paths'
import { memberStatus } from '../memberStatus'
import { useMessage } from '@/lib/useMessage'

const { render } = useMessage()

const store = useGatewayGroupsStore()
const { apply } = useGatewayApplyStore()

const detailPath = (g: GatewayGroup) => `${routingPaths.gatewayGroups}/edit/${g.id}`
const card = useRowCard(
  (g: GatewayGroup) => g.id,
  () => store.list.rows
)

onMounted(() => {
  void store.list.load()
})
</script>

<template>
  <RoutingPage
    page="gatewayGroups"
    :error="store.list.error"
    :retry="store.list.load"
    :apply="apply"
  >
    <TableContainer :empty="store.list.empty">
      <template #empty>{{ $t('routing.gateway_groups.empty') }}</template>

      <ListTable
        :caption="$t('routing.gateway_groups.title')"
        :rows="store.list.rows"
        :row-key="(g) => g.id"
        :to="detailPath"
        :row-attrs="card.rowAttrs"
        :loading="store.list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('routing.gateway_groups.columns.name') }}</BTh>
          <BTh scope="col">{{ $t('routing.gateway_groups.columns.gateways') }}</BTh>
          <BTh scope="col">{{ $t('routing.gateway_groups.columns.trigger') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh
            scope="row"
            class="text-nowrap"
          >
            <RowLink
              :to="to"
              :aria-describedby="card.describedBy(row)"
            >
              {{ row.name }}
            </RowLink>
          </BTh>
          <BTd>
            <ul class="list-unstyled mb-0">
              <li
                v-for="tier in row.tiers"
                :key="tier.tier"
                class="d-flex gap-3"
              >
                <span class="text-body-secondary text-nowrap">{{
                  $t('routing.gateway_groups.tiers.tier', { number: tier.tier })
                }}</span>
                <span class="d-flex flex-column">
                  <span
                    v-for="member in tier.members"
                    :key="member.name"
                    class="text-nowrap"
                  >
                    <StatusDot :status="memberStatus(member)" />{{ member.name }}
                  </span>
                </span>
              </li>
            </ul>
          </BTd>
          <BTd>{{ row.triggerLabel }}</BTd>
        </template>
      </ListTable>
      <RowCard
        v-slot="{ row }"
        :card="card"
      >
        <p class="fw-semibold mb-0">{{ row.name }}</p>
        <p
          v-if="row.description"
          class="mb-0 text-break"
        >
          {{ row.description }}
        </p>
        <hr class="my-2" />
        <dl class="row g-1 mb-0">
          <dt class="col-5 fw-normal text-body-secondary">
            {{ $t('routing.gateway_groups.fields.trigger.label') }}
          </dt>
          <dd class="col-7 mb-0">{{ row.triggerLabel }}</dd>
          <dt class="col-5 fw-normal text-body-secondary">
            {{ $t('routing.gateway_groups.fields.poolopts.label') }}
          </dt>
          <dd class="col-7 mb-0">
            {{ row.poolLabel ?? $t('routing.gateway_groups.pool_default') }}
          </dd>
        </dl>
        <template
          v-for="tier in row.tiers"
          :key="tier.tier"
        >
          <p class="fw-semibold mt-2 mb-1">
            {{ $t('routing.gateway_groups.tiers.tier', { number: tier.tier }) }}
          </p>
          <div
            v-for="member in tier.members"
            :key="member.name"
            class="mb-1"
          >
            <div>{{ member.name }}: {{ render(member.status) }}</div>
            <div class="small text-body-secondary">
              {{
                $t('routing.gateway_groups.member_stats', {
                  loss: member.loss,
                  delay: member.delay,
                  stddev: member.stddev,
                })
              }}
            </div>
          </div>
        </template>
      </RowCard>

      <p class="text-body-secondary mt-3 mb-0">
        {{ $t('routing.gateway_groups.usage_hint') }}
      </p>

      <template #add>
        <AddButton :to="`${routingPaths.gatewayGroups}/create`">
          {{ $t('routing.gateway_groups.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </RoutingPage>
</template>
