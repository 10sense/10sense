<script setup lang="ts">
import { mdiCog } from '@mdi/js'
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import ActionError from '@/features/app/components/ActionError.vue'
import { peerModel } from '../models'
import { usePeerGeneratorStore } from '../stores/peerGenerator'
import { usePeersStore } from '../stores/peers'

/**
 * Drawer of a WireGuard peer (dialogEditWireguardClient.xml); adds one without
 * `id`. It opens over the peers, or over the instances that list it.
 */
const props = defineProps<{
  id?: string
  /** The list it opened over. */
  closeTo: string
}>()

const { t } = useTranslation()
const router = useRouter()
const peers = usePeersStore()
const { editor, removal, psk } = peers
const generator = usePeerGeneratorStore()

const form = useModelForm({
  schema: peerModel,
  editor,
  id: () => props.id,
  closeTo: props.closeTo,
  idPrefix: 'wireguard-peer',
  textBase: 'vpn.wireguard_peer',
  name: (saved) => saved.name,
  removal,
})

/** The firewall stores its private key: its configuration can be shown again. */
const keyStored = computed(() => peers.list.rows.find((p) => p.id === props.id)?.keyStored)

function generatePsk() {
  void psk.run((key) => form.set('psk', key.psk))
}

// The generator is the list's, so the drawer makes way for it.
async function showConfig(id: string) {
  await router.push(props.closeTo)
  await generator.openPeerConfig(id)
}
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <CheckField
        v-bind="form.check('enabled')"
        switch
      />
      <TextField v-bind="form.text('name')" />
      <TextField v-bind="form.text('pubkey')" />
      <TextField v-bind="form.text('psk')">
        <template #append>
          <v-btn
            variant="outlined"
            :disabled="psk.busy"
            :aria-label="t('vpn.generate.new_psk')"
            :title="t('vpn.generate.new_psk')"
            @click="generatePsk"
          >
            <v-icon
              :icon="mdiCog"
              aria-hidden="true"
            />
          </v-btn>
        </template>
      </TextField>
      <ActionError :action="psk" />
      <TagSelectField v-bind="form.tags('tunneladdress')" />
      <TextField v-bind="form.text('serveraddress')" />
      <TextField v-bind="form.text('serverport')" />
      <TagSelectField v-bind="form.tags('servers')" />
      <TextField v-bind="form.text('keepalive')" />
    </SectionCard>

    <div
      v-if="id && keyStored"
      class="mb-3"
    >
      <v-btn
        color="primary"
        variant="outlined"
        @click="showConfig(id)"
      >
        {{ t('vpn.record.show_peer_config') }}
      </v-btn>
    </div>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
