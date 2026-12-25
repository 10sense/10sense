<script setup lang="ts">
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { servicesPaths } from '../../paths'
import { tagModel } from '../models'
import { useDnsmasqTagsStore } from '../stores/tags'

/** Drawer of a DHCP tag (dialogDHCPtag.xml); adds one without `id`. Its one
 * field names it, so the card has no heading. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useDnsmasqTagsStore()

const form = useRecordForm({
  schema: tagModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.dnsmasqTags,
  idPrefix: 'dnsmasq-tag',
  textBase: 'services.dnsmasq.tags',
  name: (saved) => saved.tag,
  removal,
})
</script>

<template>
  <FormDrawer v-bind="form.drawer">
    <SectionCard>
      <TextField v-bind="form.text('tag')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </FormDrawer>
</template>
