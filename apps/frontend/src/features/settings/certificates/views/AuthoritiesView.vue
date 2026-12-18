<script setup lang="ts">
import { onMounted } from 'vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { formatCertificateDate } from '../components/certificateDate'
import { useAuthoritiesStore } from '../stores/authorities'

const { list } = useAuthoritiesStore()
onMounted(() => void list.load())
</script>

<template>
  <SettingsPage
    page="certificates"
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('settings.certificates.authorities.empty') }}</template>
      <ListTable
        :caption="$t('settings.certificates.authorities.caption')"
        :rows="list.rows"
        :row-key="(authority) => authority.id"
        :to="(authority) => editPath(settingsPaths.certificatesAuthorities, authority.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('settings.certificates.authorities.columns.description') }}</th>
          <th scope="col">{{ $t('settings.certificates.authorities.columns.issuer') }}</th>
          <th scope="col">{{ $t('settings.certificates.authorities.columns.valid_to') }}</th>
        </template>
        <template #row="{ row, to }">
          <td role="rowheader">
            <RowLink :to="to">{{ row.name }}</RowLink>
          </td>
          <td>
            <template v-if="row.issuer.kind === 'self_signed'">
              {{ $t('settings.certificates.authorities.issuer.self_signed') }}
            </template>
            <template v-else-if="row.issuer.kind === 'authority'">{{ row.issuer.name }}</template>
            <template v-else>{{ $t('settings.certificates.authorities.issuer.unknown') }}</template>
          </td>
          <td>{{ formatCertificateDate(row.validTo) }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="`${settingsPaths.certificatesAuthorities}/create`">
          {{ $t('settings.certificates.authorities.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </SettingsPage>
</template>
