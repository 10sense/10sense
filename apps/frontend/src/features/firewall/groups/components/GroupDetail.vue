<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import InterfacesField from '@/features/app/components/form/InterfacesField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { firewallPaths } from '../../paths'
import { groupModel } from '../models'
import { useGroupsStore } from '../stores/groups'

/** Drawer of an interface group (groupEdit.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useGroupsStore()

const form = useModelForm({
  schema: groupModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.groups,
  idPrefix: 'firewall-group',
  textBase: 'firewall.groups',
})

/** The group as loaded or last saved, by its name. */
const name = computed(() => form.saved?.ifname ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('firewall.groups.title_one') : t('firewall.groups.new')"
  >
    <FormCard>
      <TextField v-bind="form.text('ifname')" />
      <InterfacesField v-bind="form.interfaces('members')" />
      <TextField
        v-bind="form.text('sequence')"
        inputmode="numeric"
      />
      <CheckField v-bind="form.check('nogroup')" />
      <TextField v-bind="form.text('descr')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('firewall.groups.remove.title')"
      :message="t('firewall.groups.remove.message')"
      :label="t('firewall.groups.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
