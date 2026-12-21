<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { gatewayModel } from '../models'
import { routingPaths } from '../paths'
import { isStored, useGatewaysStore } from '../stores/gateways'

/**
 * Drawer of a gateway (upstream's dialogEditGateway.xml); adds one without
 * `id`. The firewall checks it as it is edited. A dynamic or virtual gateway
 * (no UUID) is saved as a new one and can't be removed.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useGatewaysStore()

/** Upstream hides the monitoring options while monitoring is disabled. */
const monitored = (draft: { monitor_disable: boolean }) => !draft.monitor_disable

const form = useModelForm({
  schema: gatewayModel,
  editor,
  id: () => props.id,
  closeTo: routingPaths.gateways,
  idPrefix: 'gateway',
  textBase: 'routing.gateways',
  applies: {
    monitor_noroute: monitored,
    monitor_killstates: monitored,
    monitor_killstates_priority: monitored,
    monitor: monitored,
  },
})

/** The model's `disabled`, shown as "Enabled". */
const enabled = computed(() => {
  const binding = form.check('disabled')
  return {
    ...binding,
    modelValue: !binding.modelValue,
    'onUpdate:modelValue': (value: boolean) => binding['onUpdate:modelValue'](!value),
  }
})

const advancedKeys = [
  'weight',
  'latencylow',
  'latencyhigh',
  'losslow',
  'losshigh',
  'interval',
  'time_period',
  'loss_interval',
  'data_length',
] as const
const advancedShown = computed(() => advancedKeys.some((key) => form.revealed(key)))

/** The gateway as loaded or last saved, as messages name it. */
const name = computed(() => form.saved?.name ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('routing.gateways.edit') : t('routing.gateways.new')"
  >
    <FormCard>
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
      <CheckField
        v-bind="enabled"
        switch
      />
      <!-- The firewall refuses a new name for a stored gateway. -->
      <TextField
        v-bind="form.text('name')"
        :readonly="!!id"
        :help="id ? t('routing.gateways.fields.name.hint') : undefined"
      />
      <TextField v-bind="form.text('descr')" />
    </FormCard>

    <FormCard :title="t('routing.gateways.sections.interface')">
      <SelectField v-bind="form.select('interface')" />
      <SelectField v-bind="form.select('ipprotocol')" />
      <TextField v-bind="form.text('gateway')" />
      <CheckField v-bind="form.check('fargw')" />
    </FormCard>

    <FormCard :title="t('routing.gateways.sections.default_gateway')">
      <TextField
        v-bind="form.text('priority')"
        inputmode="numeric"
      />
      <CheckField v-bind="form.check('defaultgw')" />
    </FormCard>

    <FormCard :title="t('routing.gateways.sections.monitoring')">
      <CheckField v-bind="form.check('monitor_disable')" />
      <CheckField
        v-if="form.applies('monitor_noroute')"
        v-bind="form.check('monitor_noroute')"
      />
      <CheckField
        v-if="form.applies('monitor_killstates')"
        v-bind="form.check('monitor_killstates')"
      />
      <CheckField
        v-if="form.applies('monitor_killstates_priority')"
        v-bind="form.check('monitor_killstates_priority')"
      />
      <TextField
        v-if="form.applies('monitor')"
        v-bind="form.text('monitor')"
      />
      <CheckField v-bind="form.check('force_down')" />
    </FormCard>

    <FormCard
      v-if="advancedShown"
      :title="t('routing.gateways.sections.advanced')"
    >
      <template
        v-for="key in advancedKeys"
        :key="key"
      >
        <TextField
          v-if="form.revealed(key)"
          v-bind="form.text(key)"
          inputmode="numeric"
        />
      </template>
    </FormCard>

    <FormCard>
      <CheckField v-bind="form.check('nosync')" />
    </FormCard>

    <RecordRemoval
      v-if="id && isStored(id)"
      :id="form.id('danger')"
      :action="removal"
      :title="t('routing.gateways.remove.title', { name })"
      :message="t('routing.gateways.remove.message', { name })"
      :label="t('routing.gateways.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
