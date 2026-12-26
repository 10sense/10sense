<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useCurrentId } from '@/features/app/composables/useCurrentId'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import InfoList from '../../components/InfoList.vue'
import Notice from '@/features/app/components/Notice.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { settingsPaths } from '../../paths'
import { useHasyncStatusStore, type Service } from '../stores/status'

const store = useHasyncStatusStore()
/** With a drawer open the drawer shows the busy notice and the error of an action. */
const currentId = useCurrentId()

onMounted(() => void store.load())

// The key can hold characters that a path treats specially; the router decodes them again.
const detailPath = ({ key }: Service) =>
  `${settingsPaths.highAvailabilityStatus}/edit/${encodeURIComponent(key)}`

const isConnected = computed(() => store.connection === 'connected')
</script>

<template>
  <TabPage>
    <LoadErrorNotice
      v-if="store.versions.error"
      :error="store.versions.error"
    />
    <!-- Always mounted, for its live region. -->
    <StateNotice
      :state="store.connection === 'unknown' && store.versions.loading ? 'loading' : undefined"
    />

    <Notice
      v-if="!store.versions.error && store.connection === 'unreachable'"
      variant="warning"
    >
      {{ $t('settings.high_availability.status.unreachable') }}
      <template #actions>
        <v-btn
          variant="tonal"
          size="small"
          :to="settingsPaths.highAvailabilityConfiguration"
        >
          {{ $t('settings.high_availability.status.open_configuration') }}
        </v-btn>
      </template>
    </Notice>

    <template v-if="store.peer && !store.versions.error">
      <v-form-column class="default-form-width">
        <SectionCard :title="$t('settings.high_availability.status.sections.versions')">
          <template #info>
            <InfoList
              :items="[
                [$t('settings.high_availability.status.versions.firmware'), store.peer.firmware],
                [$t('settings.high_availability.status.versions.base'), store.peer.base],
                [$t('settings.high_availability.status.versions.kernel'), store.peer.kernel],
              ]"
            />
          </template>
        </SectionCard>
      </v-form-column>
      <Notice
        v-if="store.peer.differs"
        variant="warning"
      >
        {{ $t('settings.high_availability.status.versions.differs') }}
      </Notice>
    </template>

    <template v-if="currentId === null">
      <Notice v-if="store.act.busy">
        {{ $t('settings.high_availability.status.busy') }}
      </Notice>
      <ActionError :action="store.act" />
    </template>

    <TableContainer
      v-if="isConnected"
      :empty="store.empty"
      :error="store.services.error"
    >
      <template #empty>{{ $t('settings.high_availability.status.no_services') }}</template>
      <ListTable
        :caption="$t('settings.high_availability.status.caption')"
        :rows="store.services.rows"
        :row-key="({ key }) => key"
        :to="detailPath"
        :loading="store.services.loading"
      >
        <template #header>
          <th scope="col">{{ $t('settings.high_availability.status.columns.service') }}</th>
          <th scope="col">{{ $t('settings.high_availability.status.columns.status') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink :to="to">{{ row.description || $t('app.table.no_description') }}</RowLink>
          </th>
          <td>
            {{
              row.running
                ? $t('settings.high_availability.status.state.running')
                : $t('settings.high_availability.status.state.stopped')
            }}
          </td>
        </template>
      </ListTable>
    </TableContainer>
  </TabPage>
</template>
