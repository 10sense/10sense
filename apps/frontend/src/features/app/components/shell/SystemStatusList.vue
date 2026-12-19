<script setup lang="ts">
import { useDefaults } from 'vuetify'
import { mdiClose } from '@mdi/js'
import { useMessage } from '@/lib/useMessage'
import { useSystemStatusStore } from '../../stores/systemStatusStore'
import { STATUS_LEVELS } from '../../systemStatusLevels'
import { appPageFor } from '../../systemStatusPaths'
import RelativeTime from '../RelativeTime.vue'

// Its list is tinted by level (plugins/vuetify.ts). It is its own component
// because v-menu drops the defaults of the components around it.
useDefaults()
const store = useSystemStatusStore()
const { render } = useMessage()
</script>

<template>
  <v-list>
    <v-list-item
      v-if="store.status.error"
      base-color="error"
      role="alert"
    >
      {{ render(store.status.error) }}
    </v-list-item>
    <v-list-item v-if="!store.status.data && store.status.loading">
      <v-progress-circular
        indeterminate
        size="16"
        width="2"
        :aria-label="$t('app.system_status.loading')"
      />
    </v-list-item>
    <v-list-item v-else-if="store.status.data && store.messages.length === 0">
      {{ store.status.data.system.message }}
    </v-list-item>
    <v-list-item
      v-for="message in store.messages"
      :key="message.id"
      :base-color="STATUS_LEVELS[message.level].color"
    >
      <template #prepend>
        <span
          role="img"
          :aria-label="$t(STATUS_LEVELS[message.level].label)"
          ><v-icon
            :icon="STATUS_LEVELS[message.level].icon"
            aria-hidden="true"
        /></span>
      </template>
      <v-list-item-title class="text-wrap">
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
      </v-list-item-title>
      <p class="mb-0 text-body-small text-high-emphasis message-text">{{ message.message }}</p>
      <template
        v-if="message.canDismiss"
        #append
      >
        <v-btn
          size="small"
          variant="text"
          :icon="mdiClose"
          :aria-label="$t('app.system_status.dismiss')"
          :title="$t('app.system_status.dismiss')"
          :disabled="store.dismissal.busy"
          @click="store.dismissal.run(message.id)"
        />
      </template>
    </v-list-item>
  </v-list>
</template>

<style scoped>
.message-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
