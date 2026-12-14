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
import { formatList } from '@/lib/format'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import DnsmasqGate from '../components/DnsmasqGate.vue'
import TagFilter from '../components/TagFilter.vue'
import { useDnsmasqServiceStore } from '../stores/service'
import { useDnsmasqOptionsStore } from '../stores/options'

/** The DHCP options, filtered by tag or interface. */
const { list } = useDnsmasqOptionsStore()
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
      <template #empty>{{ $t('services.dnsmasq.options.empty') }}</template>
      <template #toolbar>
        <TableToolbar>
          <label
            for="dnsmasq-options-tags"
            class="visually-hidden"
            >{{ $t('services.dnsmasq.filter.label') }}</label
          >
          <TagFilter
            id="dnsmasq-options-tags"
            v-model="tags"
          />
        </TableToolbar>
      </template>
      <ListTable
        :caption="$t('services.dnsmasq.options.caption')"
        :rows="rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.dnsmasqOptions, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('services.dnsmasq.options.columns.description') }}</BTh>
          <BTh scope="col">{{ $t('services.dnsmasq.options.columns.type') }}</BTh>
          <BTh scope="col">{{ $t('services.dnsmasq.options.columns.option') }}</BTh>
          <BTh scope="col">{{ $t('services.dnsmasq.options.columns.interface') }}</BTh>
          <BTh scope="col">{{ $t('services.dnsmasq.options.columns.tag') }}</BTh>
          <BTh scope="col">{{ $t('services.dnsmasq.options.columns.value') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.description }}</RowLink>
          </BTh>
          <BTd>{{
            row.type === 'match'
              ? $t('services.dnsmasq.options.types.match')
              : $t('services.dnsmasq.options.types.set')
          }}</BTd>
          <BTd>{{ row.option }}</BTd>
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
          <BTd>{{ formatList(row.tags) }}</BTd>
          <BTd class="text-break">{{ row.value }}</BTd>
        </template>
        <template #empty>
          <EmptyState :text="$t('services.common.no_matches')" />
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.dnsmasqOptions)">
          {{ $t('services.dnsmasq.options.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
