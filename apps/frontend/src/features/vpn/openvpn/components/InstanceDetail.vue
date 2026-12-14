<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BButton } from 'bootstrap-vue-next'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import RecordForm from '@/features/app/components/record/RecordForm.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import ActionError from '@/features/settings/components/common/ActionError.vue'
import type { ModelForm } from '@/lib/modelSchema'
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
type Draft = ModelForm<typeof instanceModel>
const server = (draft: Draft) => draft.role === 'server'
const client = (draft: Draft) => draft.role === 'client'
const routed = (draft: Draft) => server(draft) && ['tun', 'ovpn'].includes(draft.dev_type)
const bridged = (draft: Draft) => server(draft) && draft.dev_type === 'tap'

const form = useRecordForm({
  schema: instanceModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.openvpnInstances,
  idPrefix: 'openvpn-instance',
  textBase: 'vpn.openvpn_instance',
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
  <RecordForm
    :form="form"
    :title="id ? t('vpn.openvpn_instance.title_one') : t('vpn.openvpn_instance.new')"
  >
    <FormCard>
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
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
      <TextField
        v-if="form.revealed('port-share')"
        v-bind="form.text('port-share')"
      />
      <SelectField v-bind="form.select('dev_type')" />
      <SelectField
        v-if="form.revealed('verb')"
        v-bind="form.select('verb')"
      />
      <TextField
        v-if="form.revealed('maxclients')"
        v-bind="form.text('maxclients')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('keepalive_interval')"
        v-bind="form.text('keepalive_interval')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('keepalive_timeout')"
        v-bind="form.text('keepalive_timeout')"
        inputmode="numeric"
      />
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
    </FormCard>

    <FormCard :title="t('vpn.openvpn_instance.sections.trust')">
      <SelectField v-bind="form.select('cert')" />
      <CheckField v-bind="form.check('remote_cert_tls')" />
      <SelectField
        v-if="form.revealed('ca')"
        v-bind="form.select('ca')"
      />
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
      <SelectField
        v-if="form.revealed('auth')"
        v-bind="form.select('auth')"
      />
      <MultiSelectField
        v-if="form.revealed('data-ciphers')"
        v-bind="form.multi('data-ciphers')"
      />
      <SelectField
        v-if="form.revealed('data-ciphers-fallback')"
        v-bind="form.select('data-ciphers-fallback')"
      />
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
      <CheckField
        v-if="form.revealed('username_as_common_name')"
        v-bind="form.check('username_as_common_name')"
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
      <TextField
        v-if="form.revealed('auth-gen-token-renewal')"
        v-bind="form.text('auth-gen-token-renewal')"
        inputmode="numeric"
      />
      <template v-if="form.revealed('auth-gen-token-secret')">
        <TextAreaField
          v-bind="form.text('auth-gen-token-secret')"
          monospace
        />
        <div class="mb-3">
          <BButton
            variant="outline-secondary"
            :disabled="authToken.busy"
            @click="generateToken"
          >
            {{ t('vpn.generate.new_auth_token') }}
          </BButton>
          <ActionError :action="authToken" />
        </div>
      </template>
      <CheckField
        v-if="form.revealed('provision_exclusive')"
        v-bind="form.check('provision_exclusive')"
      />
    </FormCard>

    <FormCard :title="t('vpn.openvpn_instance.sections.routing')">
      <TagSelectField v-bind="form.tags('push_route')" />
      <TagSelectField v-bind="form.tags('route')" />
      <TagSelectField
        v-if="form.revealed('push_excluded_routes')"
        v-bind="form.tags('push_excluded_routes')"
      />
    </FormCard>

    <FormCard :title="t('vpn.openvpn_instance.sections.miscellaneous')">
      <MultiSelectField v-bind="form.multi('various_flags')" />
      <MultiSelectField
        v-if="form.applies('various_push_flags')"
        v-bind="form.multi('various_push_flags')"
      />
      <TextField
        v-if="form.revealed('push_inactive')"
        v-bind="form.text('push_inactive')"
        inputmode="numeric"
      />
      <MultiSelectField
        v-if="form.applies('redirect_gateway')"
        v-bind="form.multi('redirect_gateway')"
      />
      <TextField
        v-if="form.revealed('route_metric')"
        v-bind="form.text('route_metric')"
        inputmode="numeric"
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
        v-if="form.revealed('tun_mtu')"
        v-bind="form.text('tun_mtu')"
        inputmode="numeric"
      />
      <TextField
        v-if="form.revealed('fragment')"
        v-bind="form.text('fragment')"
        inputmode="numeric"
      />
      <CheckField
        v-if="form.revealed('mssfix')"
        v-bind="form.check('mssfix')"
      />
      <CheckField
        v-if="form.revealed('compress_migrate')"
        v-bind="form.check('compress_migrate')"
      />
      <CheckField
        v-if="form.revealed('ifconfig-pool-persist')"
        v-bind="form.check('ifconfig-pool-persist')"
      />
      <TextField
        v-if="form.applies('http-proxy')"
        v-bind="form.text('http-proxy')"
      />
      <TextField
        v-if="form.revealed('verify-x509-name')"
        v-bind="form.text('verify-x509-name')"
      />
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
  </RecordForm>
</template>
