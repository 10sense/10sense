<script setup lang="ts">
import { onMounted } from 'vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { servicesPaths } from '../../../paths'
import { pdPoolModel } from '../models'
import { pdPoolName, useKeaPdPoolsStore } from '../stores/pdPools'
import { useKeaSubnets6Store } from '../stores/subnets'

/**
 * Drawer of a prefix delegation pool (dialogPDPool6.xml); adds one without
 * `id`. In a subnet of a dynamic prefix, the pool delegates from that prefix,
 * so it has none of its own.
 */
const props = defineProps<{ id?: string }>()

const { editor, removal, ownPrefix } = useKeaPdPoolsStore()
const subnets = useKeaSubnets6Store()
onMounted(() => {
  if (subnets.list.empty === null) void subnets.list.load()
})

const form = useRecordForm({
  schema: pdPoolModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.keaDhcpv6PdPools,
  idPrefix: 'kea6-pd-pool',
  textBase: 'services.kea.dhcpv6.pd_pools',
  name: pdPoolName,
  removal,
  applies: { prefix: ownPrefix, prefix_len: ownPrefix },
  dependsOn: { prefix: ['subnet'], prefix_len: ['subnet'] },
})
</script>

<template>
  <FormDrawer v-bind="form.drawer">
    <SectionCard>
      <RecordHeading
        v-if="form.name"
        :name="form.name"
      />
      <TextField
        v-if="form.applies('prefix')"
        v-bind="form.text('prefix')"
      />
      <TextField v-bind="form.text('description')" />
      <SelectField v-bind="form.select('subnet')" />
      <TextField
        v-if="form.applies('prefix_len')"
        v-bind="form.text('prefix_len')"
      />
      <TextField v-bind="form.text('delegated_len')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </FormDrawer>
</template>
