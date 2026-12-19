<script setup lang="ts">
import { computed, useId, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useSystemStatusStore } from '../../stores/systemStatusStore'
import { STATUS_LEVELS } from '../../systemStatusLevels'
import SystemStatusList from './SystemStatusList.vue'
import { mdiClipboardList } from '@mdi/js'

/** The firewall's system status messages, which upstream shows in a dialog. */
const store = useSystemStatusStore()
const titleId = `${useId()}-title`
const route = useRoute()

// Upstream asks on every page load.
watch(
  () => route.path,
  (path) => void store.load(path),
  { immediate: true }
)

/** The worst level of the listed messages, if there are any. */
const level = computed(() => {
  const value = store.status.data?.level
  return value && value !== 'OK' ? value : null
})
</script>

<template>
  <v-menu
    location="bottom end"
    :close-on-content-click="false"
    @update:model-value="(open: boolean) => open && store.load()"
  >
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="{ ...activator, 'aria-haspopup': 'dialog' }"
        class="position-relative"
        variant="text"
        size="small"
        icon
      >
        <v-icon
          :icon="mdiClipboardList"
          aria-hidden="true"
        />
        <span
          v-if="level"
          class="level-badge"
          :class="`bg-${STATUS_LEVELS[level].color}`"
          data-testid="status-level"
          aria-hidden="true"
        />
        <span class="d-sr-only">
          <template v-if="level">{{
            $t('app.system_status.show_level', { level: level.toLowerCase() })
          }}</template>
          <template v-else>{{ $t('app.system_status.show') }}</template>
        </span>
      </v-btn>
    </template>

    <v-card
      role="dialog"
      :aria-labelledby="titleId"
      class="system-status-menu"
    >
      <v-card-title
        :id="titleId"
        tag="h2"
        class="text-title-small mb-0"
      >
        {{ $t('app.system_status.title') }}
      </v-card-title>
      <SystemStatusList />
    </v-card>
  </v-menu>
</template>

<style scoped>
.system-status-menu {
  width: 24rem;
  max-height: 70vh;
  overflow-y: auto;
}
.level-badge {
  position: absolute;
  top: 0.2rem;
  right: 0.2rem;
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
}
</style>
