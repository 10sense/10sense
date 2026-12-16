<script setup lang="ts">
import { computed, onMounted } from 'vue'
import type { ServiceControl } from '@/store/slices'
import { mdiPlay, mdiRefresh, mdiStop } from '@mdi/js'

/**
 * Start, Restart and Stop of a service (as upstream's service bar next to a
 * page's title): Start while it is stopped, Restart and Stop while it runs.
 * The button of the current state shows it: a green Start that says "Running"
 * while it runs, a red Stop while it is stopped. Nothing while it is disabled or its status is
 * unknown. A `locked` service (upstream's core services) can only be restarted.
 * `name` names the service in the group's label, for several on one page.
 */
const props = defineProps<{ control: ServiceControl; locked?: boolean; name?: string }>()

onMounted(() => void props.control.load?.())

const running = computed(() => props.control.status === 'running')
const stopped = computed(() => props.control.status === 'stopped')
const busy = computed(() => props.control.busy !== null)
</script>

<template>
  <!-- One size and shape: buttons with an icon, not icon buttons (round, taller
       than Start with its "Running" text).
       Start while running and Stop while stopped keep their colour as the state:
       read-only (and aria-disabled), as Vuetify greys out a disabled flat button. -->
  <div
    v-if="running || stopped"
    class="d-flex align-center ga-2"
    role="group"
    :aria-label="
      name ? $t('app.service_control.label_named', { name }) : $t('app.service_control.label')
    "
  >
    <v-btn
      v-if="!locked"
      size="small"
      :color="running ? 'success' : undefined"
      :variant="running ? 'flat' : 'outlined'"
      :disabled="!running && (!stopped || busy)"
      :readonly="running"
      :aria-disabled="running ? 'true' : undefined"
      :title="$t('app.service_control.start')"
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
    <v-btn
      size="small"
      variant="outlined"
      :disabled="!running || busy"
      :title="$t('app.service_control.restart')"
      :aria-label="$t('app.service_control.restart')"
      :loading="control.busy === 'restart'"
      @click="control.run('restart')"
    >
      <v-icon
        :icon="mdiRefresh"
        aria-hidden="true"
      />
    </v-btn>
    <v-btn
      v-if="!locked"
      size="small"
      :color="stopped ? 'error' : undefined"
      :variant="stopped ? 'flat' : 'outlined'"
      :disabled="!stopped && (!running || busy)"
      :readonly="stopped"
      :aria-disabled="stopped ? 'true' : undefined"
      :title="$t('app.service_control.stop')"
      :aria-label="$t('app.service_control.stop')"
      :loading="control.busy === 'stop'"
      @click="control.run('stop')"
    >
      <v-icon
        :icon="mdiStop"
        aria-hidden="true"
      />
    </v-btn>
  </div>
</template>
