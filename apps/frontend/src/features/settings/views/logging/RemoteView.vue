<script setup lang="ts">
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'
import { onMounted } from 'vue'
import { BTd, BTh, BButton } from 'bootstrap-vue-next'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { destinationLabel, useSyslogDestinationsStore } from '../../stores/logging/destinations'
import { useSyslogServiceStore } from '../../stores/logging/service'

/** The remote destinations of the logs. */
const { list } = useSyslogDestinationsStore()
const { apply } = useSyslogServiceStore()

onMounted(() => void list.load())
</script>

<template>
  <SettingsPage
    page="logging"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <template #actions>
      <BButton
        :to="`${settingsPaths.loggingRemote}/create`"
        variant="outline-primary"
        size="sm"
      >
        <FontAwesomeIcon
          :icon="faPlus"
          class="me-2"
          aria-hidden="true"
        />
        {{ $t('settings.logging.remote.add') }}
      </BButton>
    </template>
    <ListTable
      :caption="$t('settings.logging.remote.caption')"
      :rows="list.rows"
      :row-key="(row) => row.id"
      :to="(row) => editPath(settingsPaths.loggingRemote, row.id)"
      :loading="list.loading"
      :empty-text="list.error ? undefined : $t('settings.logging.remote.empty')"
    >
      <template #header>
        <BTh scope="col">{{ $t('settings.logging.remote.columns.description') }}</BTh>
        <BTh scope="col">{{ $t('settings.logging.remote.columns.transport') }}</BTh>
        <BTh scope="col">{{ $t('settings.logging.remote.columns.hostname') }}</BTh>
        <BTh scope="col">{{ $t('settings.logging.remote.columns.port') }}</BTh>
      </template>
      <template #row="{ row, to }">
        <BTh scope="row">
          <!-- Never empty: it is the link to the drawer. -->
          <RowLink :to="to">{{ destinationLabel(row) }}</RowLink>
        </BTh>
        <BTd>{{ row.transport }}</BTd>
        <BTd>{{ row.hostname }}</BTd>
        <BTd>{{ row.port }}</BTd>
      </template>
    </ListTable>
  </SettingsPage>
</template>
