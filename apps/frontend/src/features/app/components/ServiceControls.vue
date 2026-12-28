<script setup lang="ts">
import { computed, onMounted } from 'vue'
import type { ServiceControl } from '@/store/slices'
import { mdiPlay, mdiRefresh, mdiStop } from '@mdi/js'

/**
 * Start, Restart and Stop of a service (as upstream's service bar next to a
 * page's title): Start while it is stopped, Restart and Stop while it runs.
 * The button of the current state shows it: a green Start that says "Running"
 * while it runs, a red Stop while it is stopped. Nothing while it is disabled or
 * its status is unknown. When the status could not be read, all are disabled and
 * none shows a state, not even an earlier one. A `locked` service (upstream's
 * core services) can only be restarted.
 * `name` names the service in the group's label, for several on one page.
 */
const props = defineProps<{ control: ServiceControl; locked?: boolean; name?: string }>()

onMounted(() => void props.control.load?.())

const running = computed(() => !props.control.failed && props.control.status === 'running')
const stopped = computed(() => !props.control.failed && props.control.status === 'stopped')
const busy = computed(() => props.control.busy !== null)
</script>

<template>
  <!-- One size and shape: buttons with an icon, not icon buttons (round, taller
       than Start with its "Running" text).
       Start while running and Stop while stopped keep their colour as the state:
       read-only (and aria-disabled), as Vuetify greys out a disabled flat button. -->
  <div
    v-if="running || stopped || control.failed"
    class="d-flex align-center ga-2"
    role="group"
    :aria-label="
      name ? $t('app.service_control.label_named', { name }) : $t('app.service_control.label')
    "
  >
    <v-tooltip
      v-if="!locked"
      :text="$t('app.service_control.start')"
      location="bottom"
    >
      <template #activator="{ props: activator }">
        <v-btn
          v-bind="activator"
          size="small"
          variant="flat"
          :color="running ? 'success' : undefined"
          :disabled="!running && (!stopped || busy)"
          :readonly="running"
          :aria-disabled="running ? 'true' : undefined"
          :aria-label="$t('app.service_control.start')"
          :loading="control.busy === 'start'"
          @click="control.run('start')"
        >
          <v-icon
            :icon="mdiPlay"
            aria-hidden="true"
          />
          <span
            v-if="running"
            class="ms-1"
            >{{ $t('app.service_control.running') }}</span
          >
        </v-btn>
      </template>
    </v-tooltip>
    <v-tooltip
      :text="$t('app.service_control.restart')"
      location="bottom"
    >
      <template #activator="{ props: activator }">
        <v-btn
          v-bind="activator"
          size="small"
          variant="flat"
          :disabled="!running || busy"
          :aria-label="$t('app.service_control.restart')"
          :loading="control.busy === 'restart'"
          @click="control.run('restart')"
        >
          <v-icon
            :icon="mdiRefresh"
            aria-hidden="true"
          />
        </v-btn>
      </template>
    </v-tooltip>
    <v-tooltip
      v-if="!locked"
      :text="$t('app.service_control.stop')"
      location="bottom"
    >
      <template #activator="{ props: activator }">
        <v-btn
          v-bind="activator"
          size="small"
          variant="flat"
          :color="stopped ? 'error' : undefined"
          :disabled="!stopped && (!running || busy)"
          :readonly="stopped"
          :aria-disabled="stopped ? 'true' : undefined"
          :aria-label="$t('app.service_control.stop')"
          :loading="control.busy === 'stop'"
          @click="control.run('stop')"
        >
          <v-icon
            :icon="mdiStop"
            aria-hidden="true"
          />
        </v-btn>
      </template>
    </v-tooltip>
  </div>
</template>
