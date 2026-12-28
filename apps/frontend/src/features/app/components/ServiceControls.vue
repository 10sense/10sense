<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import type { ServiceCommand, ServiceControl } from '@/store/slices'
import { mdiPlay, mdiRefresh, mdiStop } from '@mdi/js'
import { useFailureViewer } from '../composables/useFailureViewer'
import ErrorPopover from './ErrorPopover.vue'

/**
 * Start, Restart and Stop of a service (as upstream's service bar next to a
 * page's title): Start while it is stopped, Restart and Stop while it runs.
 * The button of the current state shows it: a green Start that says "Running"
 * while it runs, a red Stop while it is stopped. Nothing while it is disabled or
 * its status is unknown. When the status could not be read, all are disabled and
 * none shows a state, not even an earlier one. A `locked` service (upstream's
 * core services) can only be restarted.
 * A command that failed says why in a popover at its button, where the control
 * holds its error (`control.error`): until the next command or a change of
 * the status, or until the user closes it or leaves. The group stays for it,
 * whatever the status is then.
 * `name` names the service in the group's label, for several on one page.
 */
const props = defineProps<{ control: ServiceControl; locked?: boolean; name?: string }>()

onMounted(() => void props.control.load?.())

const running = computed(() => !props.control.failed && props.control.status === 'running')
const stopped = computed(() => !props.control.failed && props.control.status === 'stopped')
const busy = computed(() => props.control.busy !== null)

function errorOf(command: ServiceCommand) {
  const error = props.control.error
  return error?.command === command ? error.message : null
}

// The store outlives the page: an error from before must not open on this visit,
// and one that comes after it is a toast.
useFailureViewer(() => props.control.reporter ?? props.control)
// Before the first render, or the old error would show while it closes.
props.control.dismiss?.()
onUnmounted(() => props.control.dismiss?.())
</script>

<template>
  <!-- One size and shape: buttons with an icon, not icon buttons (round, taller
       than Start with its "Running" text).
       Start while running and Stop while stopped keep their colour as the state:
       read-only (and aria-disabled), as Vuetify greys out a disabled flat button.
       The tooltip is off while the error is open: both sit under the button. It
       repeats the button's name, so it does not describe it: the error does. -->
  <div
    v-if="running || stopped || control.failed || control.error"
    class="d-flex align-center ga-2"
    role="group"
    :aria-label="
      name ? $t('app.service_control.label_named', { name }) : $t('app.service_control.label')
    "
  >
    <ErrorPopover
      v-if="!locked"
      :error="errorOf('start')"
      placement="bottom end"
      @dismiss="control.dismiss?.()"
    >
      <template #target="{ triggerAttrs }">
        <v-btn
          v-bind="triggerAttrs"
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
          <v-tooltip
            activator="parent"
            location="bottom"
            :text="$t('app.service_control.start')"
            :disabled="errorOf('start') !== null"
            :activator-props="{ 'aria-describedby': triggerAttrs['aria-describedby'] }"
          />
        </v-btn>
      </template>
    </ErrorPopover>
    <ErrorPopover
      :error="errorOf('restart')"
      placement="bottom end"
      @dismiss="control.dismiss?.()"
    >
      <template #target="{ triggerAttrs }">
        <v-btn
          v-bind="triggerAttrs"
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
          <v-tooltip
            activator="parent"
            location="bottom"
            :text="$t('app.service_control.restart')"
            :disabled="errorOf('restart') !== null"
            :activator-props="{ 'aria-describedby': triggerAttrs['aria-describedby'] }"
          />
        </v-btn>
      </template>
    </ErrorPopover>
    <ErrorPopover
      v-if="!locked"
      :error="errorOf('stop')"
      placement="bottom end"
      @dismiss="control.dismiss?.()"
    >
      <template #target="{ triggerAttrs }">
        <v-btn
          v-bind="triggerAttrs"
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
          <v-tooltip
            activator="parent"
            location="bottom"
            :text="$t('app.service_control.stop')"
            :disabled="errorOf('stop') !== null"
            :activator-props="{ 'aria-describedby': triggerAttrs['aria-describedby'] }"
          />
        </v-btn>
      </template>
    </ErrorPopover>
  </div>
</template>
