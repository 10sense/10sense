<script setup lang="ts">
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'
import { onMounted } from 'vue'
import { BTd, BTh, BButton } from 'bootstrap-vue-next'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import { formatCertificateDate } from '../../components/certificates/certificateDate'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useAuthoritiesStore } from '../../stores/certificates/authorities'

const { list } = useAuthoritiesStore()
onMounted(() => void list.load())
</script>

<template>
  <SettingsPage
    page="certificates"
    :error="list.error"
    :retry="list.load"
  >
    <template #actions>
      <BButton
        :to="`${settingsPaths.certificatesAuthorities}/create`"
        variant="outline-primary"
        size="sm"
      >
        <FontAwesomeIcon
          :icon="faPlus"
          class="me-2"
          aria-hidden="true"
        />
        {{ $t('settings.certificates.authorities.add') }}
      </BButton>
    </template>

    <ListTable
      :caption="$t('settings.certificates.authorities.caption')"
      :rows="list.rows"
      :row-key="(authority) => authority.id"
      :to="(authority) => editPath(settingsPaths.certificatesAuthorities, authority.id)"
      :loading="list.loading"
      :empty-text="list.error ? undefined : $t('settings.certificates.authorities.empty')"
    >
      <template #header>
        <BTh scope="col">{{ $t('settings.certificates.authorities.columns.description') }}</BTh>
        <BTh scope="col">{{ $t('settings.certificates.authorities.columns.issuer') }}</BTh>
        <BTh scope="col">{{ $t('settings.certificates.authorities.columns.valid_to') }}</BTh>
      </template>
      <template #row="{ row, to }">
        <BTh scope="row">
          <RowLink :to="to">{{ row.name }}</RowLink>
        </BTh>
        <BTd>
          <template v-if="row.issuer.kind === 'self_signed'">
            {{ $t('settings.certificates.authorities.issuer.self_signed') }}
          </template>
          <template v-else-if="row.issuer.kind === 'authority'">{{ row.issuer.name }}</template>
          <template v-else>{{ $t('settings.certificates.authorities.issuer.unknown') }}</template>
        </BTd>
        <BTd>{{ formatCertificateDate(row.validTo) }}</BTd>
      </template>
    </ListTable>
  </SettingsPage>
</template>
