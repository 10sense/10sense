<script setup lang="ts">
import { computed } from 'vue'
import ActionError from '@/features/app/components/ActionError.vue'
import { useVipStatusStore } from '../stores/vipStatus'

/**
 * The node's CARP switches under the status: whether CARP is allowed,
 * persistent maintenance mode, and the demotion level. They act at once, as
 * upstream's buttons.
 */
const store = useVipStatusStore()
const carp = computed(() => store.carp)
</script>

<template>
  <section
    v-if="carp"
    aria-labelledby="carp-controls"
    class="border rounded pa-4"
  >
    <h2
      id="carp-controls"
      class="d-sr-only"
    >
      {{ $t('interfaces.vips.status.carp.title') }}
    </h2>
    <ActionError :action="store.change" />
    <v-form @submit.prevent>
      <v-switch
        id="carp-allowed"
        :model-value="carp.allowed"
        :disabled="store.change.busy"
        @update:model-value="store.change.run('allowed', $event === true)"
        :label="$t('interfaces.vips.status.carp.allowed')"
        class="mb-3"
      />
      <v-switch
        id="carp-maintenance"
        :model-value="carp.maintenance"
        :disabled="store.change.busy"
        @update:model-value="store.change.run('maintenance', $event === true)"
        :label="$t('interfaces.vips.status.carp.maintenance')"
        class="mb-3"
      />
      <!-- Read only: a value shown, not a field. -->
      <dl class="dl-grid">
        <dt>{{ $t('interfaces.vips.status.carp.demotion') }}</dt>
        <dd>{{ carp.demotion }}</dd>
      </dl>
    </v-form>
  </section>
</template>
