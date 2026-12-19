<script setup lang="ts">
import { computed } from 'vue'
import ActionError from '@/features/app/components/ActionError.vue'
import { useVipStatusStore } from '../stores/vipStatus'
import DetailItem from '@/features/app/components/facts/DetailItem.vue'
import DetailList from '@/features/app/components/facts/DetailList.vue'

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
      <DetailList>
        <DetailItem :label="$t('interfaces.vips.status.carp.demotion')">{{
          carp.demotion
        }}</DetailItem>
      </DetailList>
    </v-form>
  </section>
</template>
