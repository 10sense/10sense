<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { BButton, BSpinner } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faPlay, faRotateRight, faStop } from '@fortawesome/free-solid-svg-icons'
import type { ServiceControl } from '@/store/slices'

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
  <div
    v-if="running || stopped"
    class="d-flex gap-2"
    role="group"
    :aria-label="
      name ? $t('app.service_control.label_named', { name }) : $t('app.service_control.label')
    "
  >
    <BButton
      v-if="!locked"
      size="sm"
      :variant="running ? 'success' : 'outline-secondary'"
      :disabled="!stopped || busy"
      :title="$t('app.service_control.start')"
      :aria-label="$t('app.service_control.start')"
      @click="control.run('start')"
    >
      <BSpinner
        v-if="control.busy === 'start'"
        small
      />
      <FontAwesomeIcon
        v-else
        :icon="faPlay"
        fixed-width
        aria-hidden="true"
      />
      <span
        v-if="running"
        class="ms-1"
        >{{ $t('app.service_control.running') }}</span
      >
    </BButton>
    <BButton
      size="sm"
      variant="outline-secondary"
      :disabled="!running || busy"
      :title="$t('app.service_control.restart')"
      :aria-label="$t('app.service_control.restart')"
      @click="control.run('restart')"
    >
      <BSpinner
        v-if="control.busy === 'restart'"
        small
      />
      <FontAwesomeIcon
        v-else
        :icon="faRotateRight"
        fixed-width
        aria-hidden="true"
      />
    </BButton>
    <BButton
      v-if="!locked"
      size="sm"
      :variant="stopped ? 'danger' : 'outline-secondary'"
      :disabled="!running || busy"
      :title="$t('app.service_control.stop')"
      :aria-label="$t('app.service_control.stop')"
      @click="control.run('stop')"
    >
      <BSpinner
        v-if="control.busy === 'stop'"
        small
      />
      <FontAwesomeIcon
        v-else
        :icon="faStop"
        fixed-width
        aria-hidden="true"
      />
    </BButton>
  </div>
</template>
