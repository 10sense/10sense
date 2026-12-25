<script setup lang="ts">
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { tagModel } from '../models'
import { useDnsmasqTagsStore } from '../stores/tags'

/** Drawer of a DHCP tag (dialogDHCPtag.xml); adds one without `id`. Its one
 * field names it, so the card has no heading. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useDnsmasqTagsStore()

const form = useModelForm({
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
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <TextField v-bind="form.text('tag')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
