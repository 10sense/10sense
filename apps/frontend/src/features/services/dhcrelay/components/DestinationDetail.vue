<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { destinationModel } from '../models'
import { useDhcRelayDestinationsStore } from '../stores/destinations'

/** Drawer of a destination (dialogDest.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useDhcRelayDestinationsStore()

const form = useModelForm({
  schema: destinationModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.dhcpRelayDestinations,
  idPrefix: 'dhcrelay-destination',
  textBase: 'services.dhcp_relay.destinations',
})

/** The destination as loaded or last saved, by its name. */
const name = computed(() => form.saved?.name ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="
      id
        ? t('services.dhcp_relay.destinations.title_one')
        : t('services.dhcp_relay.destinations.add')
    "
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <TextField v-bind="form.text('name')" />
      <TagSelectField v-bind="form.tags('server')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.dhcp_relay.destinations.remove.title')"
      :message="t('services.dhcp_relay.destinations.remove.message')"
      :label="t('services.dhcp_relay.destinations.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
