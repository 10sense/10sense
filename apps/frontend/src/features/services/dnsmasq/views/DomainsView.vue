<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import DnsmasqGate from '../components/DnsmasqGate.vue'
import { useDnsmasqServiceStore } from '../stores/service'
import { useDnsmasqDomainsStore } from '../stores/domains'

/** Domain overrides: the servers that answer for a domain, in their sequence. */
const { list } = useDnsmasqDomainsStore()
const { apply, control } = useDnsmasqServiceStore()
onMounted(() => void list.load())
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
      <template #empty>{{ $t('services.dnsmasq.domains.empty') }}</template>
      <ListTable
        :caption="$t('services.dnsmasq.domains.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.dnsmasqDomains, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('services.dnsmasq.domains.columns.domain') }}</BTh>
          <BTh scope="col">{{ $t('services.dnsmasq.domains.columns.ip') }}</BTh>
          <BTh scope="col">{{ $t('services.dnsmasq.domains.columns.port') }}</BTh>
          <BTh scope="col">{{ $t('services.dnsmasq.domains.columns.alias') }}</BTh>
          <BTh scope="col">{{ $t('services.dnsmasq.domains.columns.description') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <RowLink :to="to">{{ row.domain }}</RowLink>
          </BTh>
          <BTd>{{ row.ip || '–' }}</BTd>
          <BTd>{{ row.port }}</BTd>
          <BTd>{{ row.alias }}</BTd>
          <BTd>{{ row.description }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.dnsmasqDomains)">
          {{ $t('services.dnsmasq.domains.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
