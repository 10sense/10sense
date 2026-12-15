<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh, BButton } from 'bootstrap-vue-next'
import { faGear, faPlus } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useTunablesStore } from '../../stores/hardware/tunables'

const store = useTunablesStore()
onMounted(() => void store.list.load())
</script>

<template>
  <SettingsPage
    page="hardware"
    :error="store.list.error"
    :retry="store.list.load"
    :apply="store.apply"
  >
    <template #actions>
      <BButton
        :to="`${settingsPaths.hardwareTunables}/create`"
        variant="outline-primary"
        size="sm"
      >
        <FontAwesomeIcon
          :icon="faPlus"
          class="me-2"
          aria-hidden="true"
        />
        {{ $t('settings.hardware.tunables.add') }}
      </BButton>
    </template>

    <ListTable
      :caption="$t('settings.hardware.tunables.caption')"
      :rows="store.list.rows"
      :row-key="(row) => row.id"
      :to="(row) => editPath(settingsPaths.hardwareTunables, row.id)"
      :row-class="(row) => ({ 'is-faded': row.isSystemDefault })"
      :loading="store.list.loading"
      :empty-text="store.list.error ? undefined : $t('settings.hardware.tunables.empty')"
    >
      <template #header>
        <BTh scope="col">{{ $t('settings.hardware.tunables.columns.tunable') }}</BTh>
        <BTh scope="col">{{ $t('settings.hardware.tunables.columns.value') }}</BTh>
        <BTh scope="col">{{ $t('settings.hardware.tunables.columns.description') }}</BTh>
      </template>
      <template #row="{ row, to }">
        <BTh scope="row">
          <!-- Upstream accepts a tunable without a name; its link needs a text. -->
          <RowLink :to="to">{{ row.tunable || '–' }}</RowLink>
          {{ ' ' }}
          <span
            v-if="row.isSystemDefault"
            class="ms-2"
            :title="$t('settings.hardware.tunables.system_default_label')"
          >
            <FontAwesomeIcon
              :icon="faGear"
              aria-hidden="true"
            />
            <span class="visually-hidden">
              {{ $t('settings.hardware.tunables.system_default_label') }}
            </span>
          </span>
        </BTh>
        <BTd>{{ row.value || '–' }}</BTd>
        <BTd>{{ row.description || '–' }}</BTd>
      </template>
    </ListTable>
  </SettingsPage>
</template>
