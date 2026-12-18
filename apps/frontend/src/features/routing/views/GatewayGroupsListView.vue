<script setup lang="ts">
import { onMounted } from 'vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import RowCard from '@/features/app/components/table/RowCard.vue'
import { useRowCard } from '@/features/app/components/table/useRowCard'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RoutingPage from '../components/RoutingPage.vue'
import { useGatewayGroupsStore, type GatewayGroup } from '../stores/gatewayGroups'
import { routingPaths } from '../paths'
import { memberStatus } from '../memberStatus'
import { useMessage } from '@/lib/useMessage'

const { render } = useMessage()

const store = useGatewayGroupsStore()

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
          <th scope="col">{{ $t('routing.gateway_groups.columns.name') }}</th>
          <th scope="col">{{ $t('routing.gateway_groups.columns.gateways') }}</th>
          <th scope="col">{{ $t('routing.gateway_groups.columns.trigger') }}</th>
        </template>
        <template #row="{ row, to }">
          <td
            role="rowheader"
            class="text-no-wrap"
          >
            <RowLink
              :to="to"
              :aria-describedby="card.describedBy(row)"
            >
              {{ row.name }}
            </RowLink>
          </td>
          <td>
            <ul class="list-none mb-0">
              <li
                v-for="tier in row.tiers"
                :key="tier.tier"
                class="d-flex ga-3"
              >
                <span class="text-medium-emphasis text-no-wrap">{{
                  $t('routing.gateway_groups.tiers.tier', { number: tier.tier })
                }}</span>
                <span class="d-flex flex-column">
                  <span
                    v-for="member in tier.members"
                    :key="member.name"
                    class="text-no-wrap"
                  >
                    <StatusDot :status="memberStatus(member)" />{{ member.name }}
                  </span>
                </span>
              </li>
            </ul>
          </td>
          <td>{{ row.triggerLabel }}</td>
        </template>
      </ListTable>
      <RowCard
        v-slot="{ row }"
        :card="card"
      >
        <p class="font-weight-semibold mb-0">{{ row.name }}</p>
        <p
          v-if="row.description"
          class="mb-0 text-break"
        >
          {{ row.description }}
        </p>
        <hr class="my-2" />
        <v-row
          tag="dl"
          dense
          class="mb-0"
        >
          <v-col
            tag="dt"
            cols="5"
            class="font-weight-regular text-medium-emphasis"
          >
            {{ $t('routing.gateway_groups.fields.trigger.label') }}
          </v-col>
          <v-col
            tag="dd"
            cols="7"
            >{{ row.triggerLabel }}</v-col
          >
          <v-col
            tag="dt"
            cols="5"
            class="font-weight-regular text-medium-emphasis"
          >
            {{ $t('routing.gateway_groups.fields.poolopts.label') }}
          </v-col>
          <v-col
            tag="dd"
            cols="7"
          >
            {{ row.poolLabel ?? $t('routing.gateway_groups.pool_default') }}
          </v-col>
        </v-row>
        <template
          v-for="tier in row.tiers"
          :key="tier.tier"
        >
          <p class="font-weight-semibold mt-2 mb-1">
            {{ $t('routing.gateway_groups.tiers.tier', { number: tier.tier }) }}
          </p>
          <div
            v-for="member in tier.members"
            :key="member.name"
            class="mb-1"
          >
            <div>{{ member.name }}: {{ render(member.status) }}</div>
            <div class="text-body-small text-medium-emphasis">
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

      <p class="text-medium-emphasis mt-3 mb-0">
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
