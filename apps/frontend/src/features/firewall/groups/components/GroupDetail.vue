<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import InterfacesField from '@/features/app/components/form/InterfacesField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { firewallPaths } from '../../paths'
import { groupModel } from '../models'
import { useGroupsStore } from '../stores/groups'

/** Drawer of an interface group (groupEdit.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useGroupsStore()

const form = useRecordForm({
  schema: groupModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.groups,
  idPrefix: 'firewall-group',
  textBase: 'firewall.groups',
  name: (saved) => saved.ifname,
  removal,
})
</script>

<template>
  <FormDrawer v-bind="form.drawer">
    <SectionCard>
      <TextField v-bind="form.text('ifname')" />
      <InterfacesField v-bind="form.interfaces('members')" />
      <TextField v-bind="form.text('sequence')" />
      <CheckField v-bind="form.check('nogroup')" />
      <TextField v-bind="form.text('descr')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </FormDrawer>
</template>
