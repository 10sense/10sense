<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { BButton, BDropdown, BDropdownHeader, BSpinner } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faClipboardList, faXmark } from '@fortawesome/free-solid-svg-icons'
import type { StatusLevel } from '@shared/zod/core/system-status.dto'
import { useMessage } from '@/lib/useMessage'
import { useSystemStatusStore } from '../stores/systemStatusStore'
import { appPageFor } from '../systemStatusPaths'
import RelativeTime from './RelativeTime.vue'

/** The firewall's system status messages, which upstream shows in a dialog. */
const store = useSystemStatusStore()
const { render } = useMessage()
const route = useRoute()

// Upstream asks on every page load.
watch(
  () => route.path,
  (path) => void store.load(path),
  { immediate: true }
)

const SEVERITY: Record<StatusLevel, string> = {
  ERROR: 'danger',
  WARNING: 'warning',
  NOTICE: 'info',
  OK: 'secondary',
}

/** The worst level of the listed messages, if there are any. */
const level = computed(() => {
  const value = store.status.data?.level
  return value && value !== 'OK' ? value : null
})
</script>

<template>
  <BDropdown
    size="sm"
    variant="outline-secondary"
    toggle-class="border-0 position-relative"
    menu-class="system-status-menu"
    auto-close="outside"
    end
    no-caret
    :toggle-text="$t('app.system_status.title')"
    @show="store.load()"
  >
    <template #button-content>
      <FontAwesomeIcon
        :icon="faClipboardList"
        aria-hidden="true"
      />
      <span
        v-if="level"
        class="level-badge"
        :class="`bg-${SEVERITY[level]}`"
        data-testid="status-level"
        aria-hidden="true"
      />
      <span class="visually-hidden">
        <template v-if="level">{{
          $t('app.system_status.show_level', { level: level.toLowerCase() })
        }}</template>
        <template v-else>{{ $t('app.system_status.show') }}</template>
      </span>
    </template>

    <BDropdownHeader>{{ $t('app.system_status.title') }}</BDropdownHeader>
    <li
      v-if="store.status.error"
      class="px-3 py-2 text-danger"
      role="alert"
    >
      {{ render(store.status.error) }}
    </li>
    <li
      v-if="!store.status.data && store.status.loading"
      class="px-3 py-2"
    >
      <BSpinner
        small
        :label="$t('app.system_status.loading')"
      />
    </li>
    <li
      v-else-if="store.status.data && store.messages.length === 0"
      class="px-3 py-2"
    >
      <p class="mb-0 text-body-secondary">{{ store.status.data.system.message }}</p>
    </li>
    <li
      v-for="message in store.messages"
      :key="message.id"
      class="px-3 py-2 border-top"
    >
      <div class="d-flex align-items-start gap-2">
        <span
          class="level-dot"
          :class="`bg-${SEVERITY[message.level]}`"
          aria-hidden="true"
        />
        <div class="flex-grow-1 min-w-0">
          <p class="mb-1">
            <component
              :is="appPageFor(message.location) ? 'RouterLink' : 'span'"
              class="fw-semibold"
              :to="appPageFor(message.location)"
              >{{ message.title }}</component
            >
            <small
              v-if="message.time"
              class="ms-2 text-body-secondary"
              ><RelativeTime :time="message.time"
            /></small>
          </p>
          <p class="mb-0 small message-text">{{ message.message }}</p>
        </div>
        <BButton
          v-if="message.canDismiss"
          class="border-0"
          size="sm"
          variant="outline-secondary"
          :aria-label="$t('app.system_status.dismiss')"
          :title="$t('app.system_status.dismiss')"
          :disabled="store.dismissal.busy"
          @click="store.dismissal.run(message.id)"
        >
          <FontAwesomeIcon
            :icon="faXmark"
            aria-hidden="true"
          />
        </BButton>
      </div>
    </li>
  </BDropdown>
</template>

<style scoped>
:deep(.system-status-menu) {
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
.min-w-0 {
  min-width: 0;
}
.message-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
