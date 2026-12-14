<script setup lang="ts">
import { computed } from 'vue'
import { BCard, BForm, BFormCheckbox, BFormGroup, BFormInput } from 'bootstrap-vue-next'
import ActionError from '@/features/settings/components/common/ActionError.vue'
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
  <BCard
    v-if="carp"
    tag="section"
    aria-labelledby="carp-controls"
  >
    <h2
      id="carp-controls"
      class="visually-hidden"
    >
      {{ $t('interfaces.vips.status.carp.title') }}
    </h2>
    <ActionError :action="store.change" />
    <BForm @submit.prevent>
      <BFormGroup
        :label="$t('interfaces.vips.status.carp.allowed')"
        label-for="carp-allowed"
        label-cols
        content-cols="auto"
        class="mb-3"
      >
        <BFormCheckbox
          id="carp-allowed"
          :model-value="carp.allowed"
          switch
          :disabled="store.change.busy"
          @update:model-value="store.change.run('allowed', $event === true)"
        />
      </BFormGroup>
      <BFormGroup
        :label="$t('interfaces.vips.status.carp.maintenance')"
        label-for="carp-maintenance"
        label-cols
        content-cols="auto"
        class="mb-3"
      >
        <BFormCheckbox
          id="carp-maintenance"
          :model-value="carp.maintenance"
          switch
          :disabled="store.change.busy"
          @update:model-value="store.change.run('maintenance', $event === true)"
        />
      </BFormGroup>
      <BFormGroup
        :label="$t('interfaces.vips.status.carp.demotion')"
        label-for="carp-demotion"
        label-cols
        content-cols="auto"
        class="mb-0"
      >
        <BFormInput
          id="carp-demotion"
          :model-value="carp.demotion"
          plaintext
          readonly
          class="text-end"
        />
      </BFormGroup>
    </BForm>
  </BCard>
</template>
