<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import AddButton from '@/features/app/components/table/AddButton.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import DnsmasqGate from '../components/DnsmasqGate.vue'
import TagFilter from '../components/TagFilter.vue'
import { useDnsmasqServiceStore } from '../stores/service'
import { useDnsmasqRangesStore } from '../stores/ranges'

/** The DHCP ranges, filtered by tag or interface. */
const { list } = useDnsmasqRangesStore()
const { apply, control } = useDnsmasqServiceStore()
onMounted(() => void list.load())

const tags = ref<string[]>([])
const rows = computed(() =>
  tags.value.length === 0
    ? list.rows
    : list.rows.filter((row) => row.filterKeys.some((key) => tags.value.includes(key)))
)

useNetworkInterfaceColors(
  computed(() => [...new Set(list.rows.map((row) => row.interface).filter(Boolean))].sort())
)
</script>

<template>
  <ServicePage
    page="dnsmasq"
    :control="control"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <DnsmasqGate />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.dnsmasq.ranges.empty') }}</template>
      <template #toolbar>
        <TableToolbar>
          <label
            for="dnsmasq-ranges-tags"
            class="visually-hidden"
            >{{ $t('services.dnsmasq.filter.label') }}</label
          >
          <TagFilter
            id="dnsmasq-ranges-tags"
            v-model="tags"
          />
        </TableToolbar>
      </template>
      <ListTable
        :caption="$t('services.dnsmasq.ranges.caption')"
        :rows="rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.dnsmasqRanges, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('services.dnsmasq.ranges.columns.description') }}</BTh>
          <BTh scope="col">{{ $t('services.dnsmasq.ranges.columns.interface') }}</BTh>
          <BTh scope="col">{{ $t('services.dnsmasq.ranges.columns.start') }}</BTh>
          <BTh scope="col">{{ $t('services.dnsmasq.ranges.columns.end') }}</BTh>
          <BTh scope="col">{{ $t('services.dnsmasq.ranges.columns.tag') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.description }}</RowLink>
          </BTh>
          <BTd>
            <InterfaceBadge
              v-if="row.interface"
              :name="row.interface"
            />
            <span
              v-else
              class="text-body-secondary"
              >{{ $t('services.dnsmasq.any') }}</span
            >
          </BTd>
          <BTd>{{ row.start }}</BTd>
          <BTd>{{ row.end }}</BTd>
          <BTd>{{ row.tag }}</BTd>
        </template>
        <template #empty>
          <EmptyState :text="$t('services.common.no_matches')" />
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.dnsmasqRanges)">
          {{ $t('services.dnsmasq.ranges.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
