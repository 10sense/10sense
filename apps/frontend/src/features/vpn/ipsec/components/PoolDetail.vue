<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { vpnPaths } from '../../paths'
import { poolModel } from '../models'
import { usePoolsStore } from '../stores/pools'

/** Drawer of an address pool (dialogPool.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = usePoolsStore()

const form = useModelForm({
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
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <CheckField
        v-bind="form.check('enabled')"
        switch
      />
      <TextField v-bind="form.text('name')" />
      <TextField v-bind="form.text('addrs')" />
      <TagSelectField v-bind="form.tags('dns')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
