<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedFields from '@/features/app/components/form/AdvancedFields.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import ActionError from '@/features/app/components/ActionError.vue'
import type { ModelValuesOf } from '@/lib/modelSchema'
import { vpnPaths } from '../../paths'
import { instanceModel } from '../models'
import { useInstancesStore } from '../stores/instances'

/** Drawer of an OpenVPN instance (dialogInstance.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal, authToken } = useInstancesStore()

// As upstream's instances.volt: a row shows for its role (`role_server`) or
// its role and device type (`role_server_tun`). Upstream gives the tunnel
// network to tun and ovpn (DCO) servers, the bridge to tap servers.
type Draft = ModelValuesOf<typeof instanceModel>
const server = (draft: Draft) => draft.role === 'server'
const client = (draft: Draft) => draft.role === 'client'
const routed = (draft: Draft) => server(draft) && ['tun', 'ovpn'].includes(draft.dev_type)
const bridged = (draft: Draft) => server(draft) && draft.dev_type === 'tap'

const form = useModelForm({
  schema: instanceModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.openvpnInstances,
  idPrefix: 'openvpn-instance',
  textBase: 'vpn.openvpn_instance',
  defaults: true,
  applies: {
    'port-share': server,
    maxclients: server,
    server: routed,
    server_ipv6: routed,
    nopool: routed,
    bridge_gateway: bridged,
    bridge_pool: bridged,
    topology: server,
    remote: client,
    carp_depend_on: client,
    crl: server,
    verify_client_cert: server,
    use_ocsp: server,
    cert_depth: server,
    authmode: server,
    local_group: server,
    username_as_common_name: server,
    strictusercn: server,
    username: client,
    password: client,
    'auth-gen-token': server,
    'auth-gen-token-renewal': server,
    'auth-gen-token-secret': server,
    provision_exclusive: server,
    various_push_flags: server,
    push_inactive: server,
    redirect_gateway: server,
    route_metric: server,
    register_dns: server,
    dns_domain: server,
    dns_domain_search: server,
    dns_servers: server,
    ntp_servers: server,
    compress_migrate: server,
    'ifconfig-pool-persist': server,
    'http-proxy': client,
  },
})

/** The instance as loaded or last saved, by its description. */
const name = computed(() => form.saved?.description ?? '')

function generateToken() {
  void authToken.run(({ key }) => form.set('auth-gen-token-secret', key))
}

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('vpn.openvpn_instance.title_one') : t('vpn.openvpn_instance.new')"
  >
    <FormCard>
      <SelectField v-bind="form.select('role')" />
      <TextField v-bind="form.text('description')" />
      <CheckField
        v-bind="form.check('enabled')"
        switch
      />
      <SelectField v-bind="form.select('proto')" />
      <TextField
        v-bind="form.text('port')"
        inputmode="numeric"
      />
      <TextField v-bind="form.text('local')" />
      <SelectField v-bind="form.select('dev_type')" />
      <TextField
        v-if="form.applies('server')"
        v-bind="form.text('server')"
      />
      <TextField
        v-if="form.applies('server_ipv6')"
        v-bind="form.text('server_ipv6')"
      />
      <CheckField
        v-if="form.applies('nopool')"
        v-bind="form.check('nopool')"
      />
      <TextField
        v-if="form.applies('bridge_gateway')"
        v-bind="form.text('bridge_gateway')"
      />
      <TextField
        v-if="form.applies('bridge_pool')"
        v-bind="form.text('bridge_pool')"
      />
      <SelectField
        v-if="form.applies('topology')"
        v-bind="form.select('topology')"
      />
      <TagSelectField
        v-if="form.applies('remote')"
        v-bind="form.tags('remote')"
      />
      <SelectField
        v-if="form.applies('carp_depend_on')"
        v-bind="form.select('carp_depend_on')"
      />
      <AdvancedFields
        v-bind="
          form.panel('port-share', 'verb', 'maxclients', 'keepalive_interval', 'keepalive_timeout')
        "
      >
        <TextField
          v-if="form.applies('port-share')"
          v-bind="form.text('port-share')"
        />
        <SelectField v-bind="form.select('verb')" />
        <TextField
          v-if="form.applies('maxclients')"
          v-bind="form.text('maxclients')"
          inputmode="numeric"
        />
        <TextField
          v-bind="form.text('keepalive_interval')"
          inputmode="numeric"
        />
        <TextField
          v-bind="form.text('keepalive_timeout')"
          inputmode="numeric"
        />
      </AdvancedFields>
    </FormCard>

    <FormCard :title="t('vpn.openvpn_instance.sections.trust')">
      <SelectField v-bind="form.select('cert')" />
      <CheckField v-bind="form.check('remote_cert_tls')" />
      <SelectField
        v-if="form.applies('crl')"
        v-bind="form.select('crl')"
      />
      <SelectField
        v-if="form.applies('verify_client_cert')"
        v-bind="form.select('verify_client_cert')"
      />
      <CheckField
        v-if="form.applies('use_ocsp')"
        v-bind="form.check('use_ocsp')"
      />
      <SelectField
        v-if="form.applies('cert_depth')"
        v-bind="form.select('cert_depth')"
      />
      <SelectField v-bind="form.select('tls_key')" />
      <AdvancedFields v-bind="form.panel('ca', 'auth', 'data-ciphers', 'data-ciphers-fallback')">
        <SelectField v-bind="form.select('ca')" />
        <SelectField v-bind="form.select('auth')" />
        <MultiSelectField v-bind="form.multi('data-ciphers')" />
        <SelectField v-bind="form.select('data-ciphers-fallback')" />
      </AdvancedFields>
    </FormCard>

    <FormCard :title="t('vpn.openvpn_instance.sections.authentication')">
      <MultiSelectField
        v-if="form.applies('authmode')"
        v-bind="form.multi('authmode')"
      />
      <SelectField
        v-if="form.applies('local_group')"
        v-bind="form.select('local_group')"
      />
      <SelectField
        v-if="form.applies('strictusercn')"
        v-bind="form.select('strictusercn')"
      />
      <TextField
        v-if="form.applies('username')"
        v-bind="form.text('username')"
      />
      <TextField
        v-if="form.applies('password')"
        v-bind="form.text('password')"
        type="password"
      />
      <TextField
        v-bind="form.text('reneg-sec')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.applies('auth-gen-token')"
        v-bind="form.text('auth-gen-token')"
        inputmode="numeric"
      />
      <AdvancedFields
        v-bind="
          form.panel(
            'username_as_common_name',
            'auth-gen-token-renewal',
            'auth-gen-token-secret',
            'provision_exclusive'
          )
        "
      >
        <CheckField
          v-if="form.applies('username_as_common_name')"
          v-bind="form.check('username_as_common_name')"
        />
        <TextField
          v-if="form.applies('auth-gen-token-renewal')"
          v-bind="form.text('auth-gen-token-renewal')"
          inputmode="numeric"
        />
        <template v-if="form.applies('auth-gen-token-secret')">
          <TextAreaField
            v-bind="form.text('auth-gen-token-secret')"
            monospace
          />
          <div class="mb-3">
            <v-btn
              variant="outlined"
              :disabled="authToken.busy"
              @click="generateToken"
            >
              {{ t('vpn.generate.new_auth_token') }}
            </v-btn>
            <ActionError :action="authToken" />
          </div>
        </template>
        <CheckField
          v-if="form.applies('provision_exclusive')"
          v-bind="form.check('provision_exclusive')"
        />
      </AdvancedFields>
    </FormCard>

    <FormCard :title="t('vpn.openvpn_instance.sections.routing')">
      <TagSelectField v-bind="form.tags('push_route')" />
      <TagSelectField v-bind="form.tags('route')" />
      <TagSelectField
        v-if="form.applies('push_excluded_routes')"
        v-bind="form.tags('push_excluded_routes')"
      />
    </FormCard>

    <FormCard :title="t('vpn.openvpn_instance.sections.miscellaneous')">
      <MultiSelectField v-bind="form.multi('various_flags')" />
      <MultiSelectField
        v-if="form.applies('various_push_flags')"
        v-bind="form.multi('various_push_flags')"
      />
      <MultiSelectField
        v-if="form.applies('redirect_gateway')"
        v-bind="form.multi('redirect_gateway')"
      />
      <CheckField
        v-if="form.applies('register_dns')"
        v-bind="form.check('register_dns')"
      />
      <TagSelectField
        v-if="form.applies('dns_domain')"
        v-bind="form.tags('dns_domain')"
      />
      <TagSelectField
        v-if="form.applies('dns_domain_search')"
        v-bind="form.tags('dns_domain_search')"
      />
      <TagSelectField
        v-if="form.applies('dns_servers')"
        v-bind="form.tags('dns_servers')"
      />
      <TagSelectField
        v-if="form.applies('ntp_servers')"
        v-bind="form.tags('ntp_servers')"
      />
      <TextField
        v-if="form.applies('http-proxy')"
        v-bind="form.text('http-proxy')"
      />
      <AdvancedFields
        v-bind="
          form.panel(
            'push_inactive',
            'route_metric',
            'tun_mtu',
            'fragment',
            'mssfix',
            'compress_migrate',
            'ifconfig-pool-persist',
            'verify-x509-name'
          )
        "
      >
        <TextField
          v-if="form.applies('push_inactive')"
          v-bind="form.text('push_inactive')"
          inputmode="numeric"
        />
        <TextField
          v-if="form.applies('route_metric')"
          v-bind="form.text('route_metric')"
          inputmode="numeric"
        />
        <TextField
          v-bind="form.text('tun_mtu')"
          inputmode="numeric"
        />
        <TextField
          v-bind="form.text('fragment')"
          inputmode="numeric"
        />
        <CheckField v-bind="form.check('mssfix')" />
        <CheckField
          v-if="form.applies('compress_migrate')"
          v-bind="form.check('compress_migrate')"
        />
        <CheckField
          v-if="form.applies('ifconfig-pool-persist')"
          v-bind="form.check('ifconfig-pool-persist')"
        />
        <TextField v-bind="form.text('verify-x509-name')" />
      </AdvancedFields>
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('vpn.openvpn_instance.remove.title')"
      :message="t('vpn.openvpn_instance.remove.message')"
      :label="t('vpn.openvpn_instance.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
