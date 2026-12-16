<script setup lang="ts">
import { computed, useId, watch } from 'vue'
import { useRoute } from 'vue-router'
import type { StatusLevel } from '@shared/zod/core/system-status.dto'
import { useMessage } from '@/lib/useMessage'
import { useSystemStatusStore } from '../stores/systemStatusStore'
import { appPageFor } from '../systemStatusPaths'
import RelativeTime from './RelativeTime.vue'
import { mdiClipboardList, mdiClose } from '@mdi/js'

/** The firewall's system status messages, which upstream shows in a dialog. */
const store = useSystemStatusStore()
const titleId = `${useId()}-title`
const { render } = useMessage()
const route = useRoute()

// Upstream asks on every page load.
watch(
  () => route.path,
  (path) => void store.load(path),
  { immediate: true }
)

const SEVERITY: Record<StatusLevel, string> = {
  ERROR: 'error',
  WARNING: 'warning',
  NOTICE: 'info',
  OK: 'grey',
}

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
          :class="`bg-${SEVERITY[level]}`"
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
        class="text-title-small"
      >
        {{ $t('app.system_status.title') }}
      </v-card-title>
      <ul class="list-none">
        <li
          v-if="store.status.error"
          class="px-4 py-2 text-error"
          role="alert"
        >
          {{ render(store.status.error) }}
        </li>
        <li
          v-if="!store.status.data && store.status.loading"
          class="px-4 py-2"
        >
          <v-progress-circular
            indeterminate
            size="16"
            width="2"
            :aria-label="$t('app.system_status.loading')"
          />
        </li>
        <li
          v-else-if="store.status.data && store.messages.length === 0"
          class="px-4 py-2"
        >
          <p class="mb-0 text-medium-emphasis">{{ store.status.data.system.message }}</p>
        </li>
        <li
          v-for="message in store.messages"
          :key="message.id"
          class="px-4 py-2 border-t"
        >
          <div class="d-flex align-start ga-2">
            <span
              class="level-dot"
              :class="`bg-${SEVERITY[message.level]}`"
              aria-hidden="true"
            />
            <div class="flex-grow-1 min-w-0">
              <p class="mb-1">
                <component
                  :is="appPageFor(message.location) ? 'RouterLink' : 'span'"
                  class="font-weight-semibold"
                  :to="appPageFor(message.location)"
                  >{{ message.title }}</component
                >
                <small
                  v-if="message.time"
                  class="ms-2 text-medium-emphasis"
                  ><RelativeTime :time="message.time"
                /></small>
              </p>
              <p class="mb-0 text-body-small message-text">{{ message.message }}</p>
            </div>
            <v-btn
              v-if="message.canDismiss"
              size="small"
              variant="text"
              :icon="mdiClose"
              :aria-label="$t('app.system_status.dismiss')"
              :title="$t('app.system_status.dismiss')"
              :disabled="store.dismissal.busy"
              @click="store.dismissal.run(message.id)"
            />
          </div>
        </li>
      </ul>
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
.level-dot {
  flex: none;
  width: 0.6rem;
  height: 0.6rem;
  margin-top: 0.4rem;
  border-radius: 50%;
}
.list-none {
  padding: 0;
  list-style: none;
}
.min-w-0 {
  min-width: 0;
}
.message-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
