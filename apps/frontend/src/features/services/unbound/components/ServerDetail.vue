<script setup lang="ts">
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { serverModel, type ServerForm } from '../models'
import { defaultPort, serverFormName, useUnboundServersStore } from '../stores/servers'

/** Drawer of a forwarding server, plain or DNS over TLS (dialogDot.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { editor, removal } = useUnboundServersStore()

/** The certificate hostname is for DNS over TLS, TCP-only transport for plain forwarding. */
const tls = (draft: ServerForm) => draft.type
const plain = (draft: ServerForm) => !draft.type

const form = useModelForm({
  schema: serverModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.unboundForwarding,
  idPrefix: 'unbound-server',
  textBase: 'services.unbound.servers',
  name: serverFormName,
  removal,
  applies: { verify: tls, forward_tcp_upstream: plain },
})

/** Switching DNS over TLS moves the port along, unless one of the user's own was set. */
function followPort(on: boolean) {
  const port = form.draft?.port ?? ''
  if (port === '' || port === defaultPort(!on)) form.set('port', defaultPort(on))
}
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('description')" />
      <TextField v-bind="form.text('domain')" />
      <TextField v-bind="form.text('server')" />
      <CheckField
        v-bind="form.check('type')"
        @update:model-value="followPort"
      />
      <TextField
        v-if="form.applies('verify')"
        v-bind="form.text('verify')"
      />
      <TextField v-bind="form.text('port')" />
      <CheckField v-bind="form.check('forward_first')" />
      <CheckField
        v-if="form.applies('forward_tcp_upstream')"
        v-bind="form.check('forward_tcp_upstream')"
      />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
