<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { vpnPaths } from '../../paths'
import { overrideModel } from '../models'
import { useOverridesStore } from '../stores/overrides'

/** Drawer of a client specific override (dialogCSO.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useOverridesStore()

const form = useModelForm({
  schema: overrideModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.openvpnOverrides,
  idPrefix: 'openvpn-override',
  textBase: 'vpn.openvpn_override',
})

/** The override as loaded or last saved, by its common name. */
const name = computed(() => form.saved?.common_name ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('vpn.openvpn_override.title_one') : t('vpn.openvpn_override.new')"
  >
    <FormCard>
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
      <CheckField
        v-bind="form.check('enabled')"
        switch
      />
      <MultiSelectField v-bind="form.multi('servers')" />
      <TextField v-bind="form.text('description')" />
      <TextField v-bind="form.text('common_name')" />
      <CheckField v-bind="form.check('block')" />
      <CheckField
        v-if="form.revealed('push_reset')"
        v-bind="form.check('push_reset')"
      />
    </FormCard>

    <FormCard :title="t('vpn.openvpn_override.sections.tunnel_settings')">
      <TextField v-bind="form.text('tunnel_network')" />
      <TextField v-bind="form.text('tunnel_networkv6')" />
      <TagSelectField v-bind="form.tags('local_networks')" />
      <TagSelectField v-bind="form.tags('remote_networks')" />
      <TextField
        v-if="form.revealed('route_gateway')"
        v-bind="form.text('route_gateway')"
      />
      <MultiSelectField v-bind="form.multi('redirect_gateway')" />
    </FormCard>

    <FormCard :title="t('vpn.openvpn_override.sections.client_settings')">
      <CheckField v-bind="form.check('register_dns')" />
      <TagSelectField v-bind="form.tags('dns_domain')" />
      <TagSelectField v-bind="form.tags('dns_domain_search')" />
      <TagSelectField v-bind="form.tags('dns_servers')" />
      <TagSelectField v-bind="form.tags('ntp_servers')" />
      <TagSelectField
        v-if="form.revealed('wins_servers')"
        v-bind="form.tags('wins_servers')"
      />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('vpn.openvpn_override.remove.title')"
      :message="t('vpn.openvpn_override.remove.message')"
      :label="t('vpn.openvpn_override.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
