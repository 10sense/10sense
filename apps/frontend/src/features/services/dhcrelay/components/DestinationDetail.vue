<script setup lang="ts">
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { destinationModel } from '../models'
import { useDhcRelayDestinationsStore } from '../stores/destinations'

/** Drawer of a destination (dialogDest.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useDhcRelayDestinationsStore()

const form = useModelForm({
  schema: destinationModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.dhcpRelayDestinations,
  idPrefix: 'dhcrelay-destination',
  textBase: 'services.dhcp_relay.destinations',
  name: (saved) => saved.name,
  removal,
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <RecordHeading
        v-if="form.name"
        :name="form.name"
      />
      <TextField v-bind="form.text('name')" />
      <TagSelectField v-bind="form.tags('server')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
