<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import ListField from '@/features/app/components/form/ListField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { vpnPaths } from '../../paths'
import { poolModel } from '../models'
import { usePoolsStore } from '../stores/pools'

/** Drawer of an address pool (dialogPool.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = usePoolsStore()

const form = useRecordForm({
  schema: poolModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.ipsecPools,
  idPrefix: 'ipsec-pool',
  textBase: 'vpn.ipsec_pool',
  name: (saved) => saved.name,
  removal,
})
</script>

<template>
  <FormDrawer v-bind="form.drawer">
    <SectionCard>
      <CheckField
        v-bind="form.check('enabled')"
        switch
      />
      <TextField v-bind="form.text('name')" />
      <TextField v-bind="form.text('addrs')" />
      <ListField v-bind="form.tags('dns')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </FormDrawer>
</template>
