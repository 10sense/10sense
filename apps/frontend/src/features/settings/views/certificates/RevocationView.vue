<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { BButton, BTd, BTh } from 'bootstrap-vue-next'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import RevokedCount from '../../components/certificates/RevokedCount.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useRevocationStore } from '../../stores/certificates/revocation'

/**
 * One row per authority. The table comes from the search at once; each row's
 * count is filled in when it arrives, and a count that fails leaves the rest alone.
 */
const store = useRevocationStore()

onMounted(() => void store.list.load())
// Counts that have not started are of no use to a tab that is left.
onBeforeUnmount(() => store.counts.cancel())

/** No authority at all: there is nothing to revoke for. */
const isEmpty = computed(
  () => store.list.rows.length === 0 && !store.list.loading && store.list.error === null
)
</script>

<template>
  <SettingsPage
    page="certificates"
    :error="store.list.error"
    :retry="store.list.load"
  >
    <StateNotice
      v-if="isEmpty"
      state="empty"
      :message="$t('settings.certificates.revocation.empty')"
    >
      <template #actions>
        <BButton
          variant="secondary"
          size="sm"
          :to="settingsPaths.certificatesAuthorities"
        >
          {{ $t('settings.certificates.revocation.open_authorities') }}
        </BButton>
      </template>
    </StateNotice>

    <ListTable
      v-else
      :caption="$t('settings.certificates.revocation.caption')"
      :rows="store.list.rows"
      :row-key="(row) => row.id"
      :to="(row) => editPath(settingsPaths.certificatesRevocation, row.id)"
      :loading="store.list.loading"
    >
      <template #header>
        <BTh scope="col">{{ $t('settings.certificates.revocation.columns.authority') }}</BTh>
        <BTh scope="col">{{ $t('settings.certificates.revocation.columns.revoked') }}</BTh>
      </template>
      <template #row="{ row, to }">
        <BTh scope="row">
          <RowLink :to="to">{{ row.name }}</RowLink>
        </BTh>
        <BTd>
          <RevokedCount
            :name="row.name"
            :has-list="row.hasList"
            :count="store.counts.byId[row.id]"
            @retry="store.counts.refresh(row.id)"
          />
        </BTd>
      </template>
    </ListTable>
  </SettingsPage>
</template>
