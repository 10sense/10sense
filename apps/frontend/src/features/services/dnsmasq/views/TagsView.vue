<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { BTh } from 'bootstrap-vue-next'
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
import { useDnsmasqTagsStore } from '../stores/tags'

/** The DHCP tags that hosts, ranges and options set and match. */
const { list } = useDnsmasqTagsStore()
const { apply, control } = useDnsmasqServiceStore()
onMounted(() => void list.load())

const tags = ref<string[]>([])
const rows = computed(() =>
  tags.value.length === 0
    ? list.rows
    : list.rows.filter((row) => row.filterKeys.some((key) => tags.value.includes(key)))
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
      <template #empty>{{ $t('services.dnsmasq.tags.empty') }}</template>
      <template #toolbar>
        <TableToolbar>
          <label
            for="dnsmasq-tags-tags"
            class="visually-hidden"
            >{{ $t('services.dnsmasq.filter.label') }}</label
          >
          <TagFilter
            id="dnsmasq-tags-tags"
            v-model="tags"
            no-interfaces
          />
        </TableToolbar>
      </template>
      <ListTable
        :caption="$t('services.dnsmasq.tags.caption')"
        :rows="rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.dnsmasqTags, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('services.dnsmasq.tags.columns.tag') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.tag }}</RowLink>
          </BTh>
        </template>
        <template #empty>
          <EmptyState :text="$t('services.common.no_matches')" />
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.dnsmasqTags)">
          {{ $t('services.dnsmasq.tags.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
