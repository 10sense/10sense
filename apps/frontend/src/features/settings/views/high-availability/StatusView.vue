<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { BButton, BTd, BTh } from 'bootstrap-vue-next'
import { useCurrentId } from '@/features/app/composables/useCurrentId'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import InfoList from '../../components/common/InfoList.vue'
import Notice from '@/features/app/components/Notice.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { settingsPaths } from '../../paths'
import { useHasyncStatusStore, type Service } from '../../stores/high-availability/status'

const store = useHasyncStatusStore()
/** With a drawer open the drawer shows the busy notice and the error of an action. */
const currentId = useCurrentId()

onMounted(() => void store.load())

/** For the page's error and Retry: either request can fail. */
const loadState = computed(() => ({ error: store.loadError, load: store.load }))

// The key can hold characters that a path treats specially; the router decodes them again.
const detailPath = ({ key }: Service) =>
  `${settingsPaths.highAvailabilityStatus}/edit/${encodeURIComponent(key)}`

const isConnected = computed(() => store.connection === 'connected')
const hasServices = computed(() => store.services.rows.length > 0)
/** The restart of nothing would, upstream, restart a service without a name. */
const canRestartAll = computed(() => isConnected.value && hasServices.value && !store.act.busy)
/** Only an answer says so: the versions came, and the services request did not fail. */
const isEmpty = computed(
  () =>
    isConnected.value &&
    store.isLoaded &&
    !store.versions.loading &&
    !store.services.loading &&
    store.loadError === null &&
    !hasServices.value
)

function restartAll() {
  void store.act.run({ action: 'restart_all' })
}
</script>

<template>
  <SettingsPage
    page="high-availability"
    :error="loadState.error"
    :retry="loadState.load"
  >
    <template #actions>
      <ConfirmingButton
        color="primary"
        variant="outlined"
        size="small"
        :title="$t('settings.high_availability.status.actions.restart_all.title')"
        :message="$t('settings.high_availability.status.actions.restart_all.message')"
        :confirm-label="$t('settings.high_availability.status.actions.restart_all.proceed')"
        :loading="store.act.running === 'restart_all'"
        :disabled="!canRestartAll"
        @confirm="restartAll"
      >
        {{ $t('settings.high_availability.status.actions.restart_all.label') }}
      </ConfirmingButton>
    </template>

    <!-- Always mounted, for its live region. -->
    <StateNotice
      :state="store.connection === 'unknown' && store.versions.loading ? 'loading' : undefined"
    />

    <Notice
      v-if="store.connection === 'unreachable'"
      variant="warning"
    >
      {{ $t('settings.high_availability.status.unreachable') }}
      <template #actions>
        <BButton
          variant="secondary"
          size="sm"
          :to="settingsPaths.highAvailabilityConfiguration"
        >
          {{ $t('settings.high_availability.status.open_configuration') }}
        </BButton>
      </template>
    </Notice>

    <template v-if="store.peer">
      <SettingsCard :title="$t('settings.high_availability.status.sections.versions')">
        <template #info>
          <InfoList
            :items="[
              [$t('settings.high_availability.status.versions.firmware'), store.peer.firmware],
              [$t('settings.high_availability.status.versions.base'), store.peer.base],
              [$t('settings.high_availability.status.versions.kernel'), store.peer.kernel],
            ]"
          />
        </template>
      </SettingsCard>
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

    <Notice
      v-if="isEmpty"
      variant="secondary"
    >
      {{ $t('settings.high_availability.status.no_services') }}
    </Notice>
    <ListTable
      v-else-if="isConnected"
      :caption="$t('settings.high_availability.status.caption')"
      :rows="store.services.rows"
      :row-key="({ key }) => key"
      :to="detailPath"
      :loading="store.services.loading"
    >
      <template #header>
        <BTh scope="col">{{ $t('settings.high_availability.status.columns.service') }}</BTh>
        <BTh scope="col">{{ $t('settings.high_availability.status.columns.status') }}</BTh>
      </template>
      <template #row="{ row, to }">
        <BTh scope="row">
          <RowLink :to="to">{{ row.description }}</RowLink>
        </BTh>
        <BTd>
          {{
            row.running
              ? $t('settings.high_availability.status.state.running')
              : $t('settings.high_availability.status.state.stopped')
          }}
        </BTd>
      </template>
    </ListTable>
  </SettingsPage>
</template>
