<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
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
import { useDnsmasqBootsStore } from '../stores/boots'

/** The DHCP boot options, filtered by tag or interface. */
const { list } = useDnsmasqBootsStore()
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
      <template #empty>{{ $t('services.dnsmasq.boots.empty') }}</template>
      <template #toolbar>
        <TableToolbar>
          <label
            for="dnsmasq-boots-tags"
            class="d-sr-only"
            >{{ $t('services.dnsmasq.filter.label') }}</label
          >
          <TagFilter
            id="dnsmasq-boots-tags"
            v-model="tags"
          />
        </TableToolbar>
      </template>
      <ListTable
        :caption="$t('services.dnsmasq.boots.caption')"
        :rows="rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.dnsmasqBoot, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('services.dnsmasq.boots.columns.description') }}</th>
          <th scope="col">{{ $t('services.dnsmasq.boots.columns.interface') }}</th>
          <th scope="col">{{ $t('services.dnsmasq.boots.columns.tag') }}</th>
          <th scope="col">{{ $t('services.dnsmasq.boots.columns.filename') }}</th>
          <th scope="col">{{ $t('services.dnsmasq.boots.columns.servername') }}</th>
          <th scope="col">{{ $t('services.dnsmasq.boots.columns.address') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink :to="to">{{ row.description || $t('app.table.no_description') }}</RowLink>
          </th>
          <td>
            <InterfaceBadge
              v-if="row.interface"
              :name="row.interface"
            />
            <span
              v-else
              class="text-medium-emphasis"
              >{{ $t('services.dnsmasq.any') }}</span
            >
          </td>
          <td>{{ formatList(row.tags) }}</td>
          <td class="text-break">{{ row.filename }}</td>
          <td>{{ row.servername }}</td>
          <td>{{ row.address }}</td>
        </template>
        <template #empty>
          <EmptyState :text="$t('services.common.no_matches')" />
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.dnsmasqBoot)">
          {{ $t('services.dnsmasq.boots.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
