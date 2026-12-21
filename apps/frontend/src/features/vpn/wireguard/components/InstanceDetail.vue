<script setup lang="ts">
import { mdiCog } from '@mdi/js'
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import ActionError from '@/features/app/components/ActionError.vue'
import { vpnPaths } from '../../paths'
import { instanceModel } from '../models'
import { useInstancesStore } from '../stores/instances'
import { usePeerGeneratorStore } from '../stores/peerGenerator'

/** Drawer of a WireGuard instance (dialogEditWireguardServer.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const router = useRouter()
const { editor, removal, keyPair } = useInstancesStore()
const generator = usePeerGeneratorStore()

const form = useModelForm({
  schema: instanceModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.wireguardInstances,
  idPrefix: 'wireguard-instance',
  textBase: 'vpn.wireguard_instance',
})

/** The instance as loaded or last saved, by its name. */
const name = computed(() => form.saved?.name ?? '')

function generateKeys() {
  void keyPair.run(({ pubkey, privkey }) => {
    form.set('pubkey', pubkey)
    form.set('privkey', privkey)
  })
}

// Upstream's "Peer generator" section: the generator is the list's, so the
// drawer makes way for it.
async function generatePeer(id: string) {
  await router.push(vpnPaths.wireguardInstances)
  await generator.openGenerator(id)
}

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('vpn.wireguard_instance.title_one') : t('vpn.wireguard_instance.new')"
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
      <TextField v-bind="form.text('name')" />
      <TextField v-bind="form.text('instance')" />
      <TextField v-bind="form.text('pubkey')">
        <template #append>
          <v-btn
            variant="outlined"
            :disabled="keyPair.busy"
            :aria-label="t('vpn.generate.new_keypair')"
            :title="t('vpn.generate.new_keypair')"
            @click="generateKeys"
          >
            <v-icon
              :icon="mdiCog"
              aria-hidden="true"
            />
          </v-btn>
        </template>
      </TextField>
      <ActionError :action="keyPair" />
      <TextField v-bind="form.text('privkey')" />
      <TextField
        v-bind="form.text('port')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('mtu')"
        v-bind="form.text('mtu')"
        inputmode="numeric"
      />
      <TagSelectField
        v-if="form.revealed('dns')"
        v-bind="form.tags('dns')"
      />
      <TagSelectField v-bind="form.tags('tunneladdress')" />
      <SelectField v-bind="form.select('carp_depend_on')" />
      <TagSelectField v-bind="form.tags('peers')" />
      <CheckField v-bind="form.check('disableroutes')" />
      <TextField
        v-if="form.revealed('gateway')"
        v-bind="form.text('gateway')"
      />
      <CheckField v-bind="form.check('debug')" />
    </FormCard>

    <div
      v-if="id"
      class="mb-3"
    >
      <v-btn
        color="primary"
        variant="outlined"
        @click="generatePeer(id)"
      >
        {{ t('vpn.record.generate_peer') }}
      </v-btn>
    </div>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('vpn.wireguard_instance.remove.title')"
      :message="t('vpn.wireguard_instance.remove.message')"
      :label="t('vpn.wireguard_instance.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
