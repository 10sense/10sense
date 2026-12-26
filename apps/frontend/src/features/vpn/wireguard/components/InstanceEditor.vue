<script setup lang="ts">
import { mdiCog } from '@mdi/js'
import { useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import ListField from '@/features/app/components/form/ListField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedPanel from '@/features/app/components/form/AdvancedPanel.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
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

const form = useRecordForm({
  schema: instanceModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.wireguardInstances,
  idPrefix: 'wireguard-instance',
  textBase: 'vpn.wireguard_instance',
  name: (saved) => saved.name,
  removal,
  defaults: true,
})

function generateKeys() {
  void keyPair.run(({ pubkey, privkey }) => {
    form.set('pubkey', pubkey)
    form.set('privkey', privkey)
  })
}

// Upstream's "Peer generator" section: the generator is the list's, so the
// drawer makes way for it, unless the user keeps editing.
async function generatePeer(id: string) {
  if (await router.push(vpnPaths.wireguardInstances)) return
  await generator.openGenerator(id)
}
</script>

<template>
  <FormDrawer v-bind="form.drawer">
    <SectionCard>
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
      <TextField v-bind="form.text('port')" />
      <ListField v-bind="form.tags('tunneladdress')" />
      <SelectField v-bind="form.select('carp_depend_on')" />
      <ListField v-bind="form.tags('peers')" />
      <CheckField v-bind="form.check('disableroutes')" />
      <CheckField v-bind="form.check('debug')" />
      <AdvancedPanel v-bind="form.panel('mtu', 'dns', 'gateway')">
        <TextField v-bind="form.text('mtu')" />
        <ListField v-bind="form.tags('dns')" />
        <TextField v-bind="form.text('gateway')" />
      </AdvancedPanel>
    </SectionCard>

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
      v-bind="form.removal"
    />
  </FormDrawer>
</template>
