<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { mdiPause, mdiPencil, mdiPlay, mdiPlus, mdiRefresh } from '@mdi/js'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import { useDashboardStore } from '../stores/dashboardStore'
import DashboardGrid from '../components/DashboardGrid.vue'
import AddWidgetDialog from '../components/AddWidgetDialog.vue'
import WidgetOptionsDialog from '../components/WidgetOptionsDialog.vue'

const store = useDashboardStore()
const { paused, lastUpdated, editing, dirty, loaded } = storeToRefs(store)
const adding = ref(false)

// Also when it is held already: another tab or the upstream GUI may have changed it.
void store.load()

// A draft left on another page would come back half done.
// Also ends one that is about to begin.
onBeforeUnmount(() => store.cancelEditing())
</script>

<template>
  <div class="d-flex flex-wrap align-center ga-2 mb-3">
    <h1 class="text-headline-medium mb-0 me-auto">{{ $t('dashboard.title') }}</h1>
    <template v-if="editing">
      <span class="text-medium-emphasis text-body-small">{{ $t('dashboard.edit.hint') }}</span>
      <v-btn
        variant="tonal"
        :disabled="store.locked"
        @click="adding = true"
      >
        <v-icon
          :icon="mdiPlus"
          class="me-2"
          aria-hidden="true"
        />
        {{ $t('dashboard.actions.add') }}
      </v-btn>
      <ConfirmingButton
        variant="tonal"
        :title="$t('dashboard.restore.title')"
        :message="$t('dashboard.restore.message')"
        :loading="store.restoreDefaults.busy"
        :disabled="store.save.busy"
        @confirm="store.restoreDefaults.run()"
      >
        {{ $t('dashboard.actions.restore') }}
      </ConfirmingButton>
      <v-btn
        variant="text"
        :disabled="store.save.busy"
        @click="store.cancelEditing()"
      >
        {{ $t('common.cancel') }}
      </v-btn>
      <v-btn
        color="primary"
        variant="flat"
        :disabled="!dirty || store.restoreDefaults.busy"
        :loading="store.save.busy"
        @click="store.save.run()"
      >
        {{ $t('common.save') }}
      </v-btn>
    </template>
    <template v-else>
      <span
        v-if="lastUpdated"
        class="text-medium-emphasis text-body-small"
      >
        {{ $t('dashboard.last_updated', { time: lastUpdated }) }}
      </span>
      <v-btn
        variant="tonal"
        @click="paused = !paused"
      >
        <v-icon
          :icon="paused ? mdiPlay : mdiPause"
          class="me-2"
          aria-hidden="true"
        />
        {{ paused ? $t('dashboard.actions.resume') : $t('dashboard.actions.pause') }}
      </v-btn>
      <v-btn
        variant="tonal"
        :disabled="!loaded"
        :loading="store.edit.busy"
        @click="store.edit.run()"
      >
        <v-icon
          :icon="mdiPencil"
          class="me-2"
          aria-hidden="true"
        />
        {{ $t('dashboard.actions.edit') }}
      </v-btn>
      <v-btn
        color="primary"
        variant="flat"
        :loading="store.dashboard.loading"
        @click="store.reload()"
      >
        <v-icon
          :icon="mdiRefresh"
          class="me-2"
          aria-hidden="true"
        />
        {{ $t('common.refresh') }}
      </v-btn>
    </template>
  </div>

  <v-alert
    v-if="store.dashboard.error && !loaded"
    color="error"
    class="mb-3"
  >
    {{ $t('dashboard.errors.layout') }}
  </v-alert>
  <p
    v-else-if="!loaded"
    class="mb-0"
  >
    {{ $t('dashboard.loading') }}
  </p>
  <DashboardGrid v-else />

  <AddWidgetDialog v-model="adding" />
  <WidgetOptionsDialog />
</template>
