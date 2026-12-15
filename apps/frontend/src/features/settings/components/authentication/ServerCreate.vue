<script setup lang="ts">
import { computed, provide, useId } from 'vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { settingsPaths } from '../../paths'
import ApiNotice from '@/features/app/components/ApiNotice.vue'
import { tabNoticeKey } from '@/features/app/components/apiNotice'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'

// OPNsense has no API for authentication servers (legacy system_authservers.php), so the drawer is
// read-only. It shows the fields of an LDAP server, as the mock does.

const noticeId = useId()
// As on a static tab: disables every card, and describes it with the one notice.
provide(
  tabNoticeKey,
  computed(() => noticeId)
)
</script>

<template>
  <DetailDrawer
    :title="$t('settings.authentication.servers.add')"
    :close-to="settingsPaths.authenticationServers"
  >
    <SettingsCard :title="$t('settings.authentication.servers.sections.server')">
      <template #notice>
        <ApiNotice
          :id="noticeId"
          level="card"
        >
          {{ $t('settings.authentication.servers.read_only') }}
        </ApiNotice>
      </template>
      <template #default>
        <TextField
          id="server-name"
          model-value=""
          :label="$t('settings.authentication.servers.fields.name.label')"
        />
        <SelectField
          id="server-type"
          model-value=""
          :options="[]"
          :label="$t('settings.authentication.servers.fields.type.label')"
        />
        <TextField
          id="server-ldap_host"
          model-value=""
          :label="$t('settings.authentication.servers.fields.ldap_host.label')"
          :help="$t('settings.authentication.servers.fields.ldap_host.help')"
        />
        <TextField
          id="server-ldap_port"
          model-value=""
          :label="$t('settings.authentication.servers.fields.ldap_port.label')"
        />
        <SelectField
          id="server-ldap_urltype"
          model-value=""
          :options="[]"
          :label="$t('settings.authentication.servers.fields.ldap_urltype.label')"
          :help="$t('settings.authentication.servers.fields.ldap_urltype.help')"
        />
        <SelectField
          id="server-ldap_protver"
          model-value=""
          :options="[]"
          :label="$t('settings.authentication.servers.fields.ldap_protver.label')"
        />
      </template>
    </SettingsCard>
    <SettingsCard :title="$t('settings.authentication.servers.sections.bind')">
      <TextField
        id="server-ldap_binddn"
        model-value=""
        :label="$t('settings.authentication.servers.fields.ldap_binddn.label')"
        :help="$t('settings.authentication.servers.fields.ldap_binddn.help')"
      />
      <TextField
        id="server-ldap_bindpw"
        model-value=""
        type="password"
        :label="$t('settings.authentication.servers.fields.ldap_bindpw.label')"
      />
    </SettingsCard>
    <SettingsCard :title="$t('settings.authentication.servers.sections.search')">
      <SelectField
        id="server-ldap_scope"
        model-value=""
        :options="[]"
        :label="$t('settings.authentication.servers.fields.ldap_scope.label')"
      />
      <TextField
        id="server-ldap_basedn"
        model-value=""
        :label="$t('settings.authentication.servers.fields.ldap_basedn.label')"
      />
      <TextField
        id="server-ldap_authcn"
        model-value=""
        :label="$t('settings.authentication.servers.fields.ldap_authcn.label')"
        :help="$t('settings.authentication.servers.fields.ldap_authcn.help')"
      />
      <TextField
        id="server-ldap_extended_query"
        model-value=""
        :label="$t('settings.authentication.servers.fields.ldap_extended_query.label')"
        :help="$t('settings.authentication.servers.fields.ldap_extended_query.help')"
      />
      <SelectField
        id="server-ldap_tmpltype"
        model-value=""
        :options="[]"
        :label="$t('settings.authentication.servers.fields.ldap_tmpltype.label')"
      />
      <TextField
        id="server-ldap_attr_user"
        model-value=""
        :label="$t('settings.authentication.servers.fields.ldap_attr_user.label')"
        :help="$t('settings.authentication.servers.fields.ldap_attr_user.help')"
      />
    </SettingsCard>
    <SettingsCard :title="$t('settings.authentication.servers.sections.users')">
      <CheckField
        id="server-ldap_read_properties"
        :model-value="false"
        :label="$t('settings.authentication.servers.fields.ldap_read_properties.label')"
        :help="$t('settings.authentication.servers.fields.ldap_read_properties.help')"
      />
      <CheckField
        id="server-sync_memberof"
        :model-value="false"
        :label="$t('settings.authentication.servers.fields.sync_memberof.label')"
        :help="$t('settings.authentication.servers.fields.sync_memberof.help')"
      />
      <CheckField
        id="server-sync_create_local_users"
        :model-value="false"
        :label="$t('settings.authentication.servers.fields.sync_create_local_users.label')"
        :help="$t('settings.authentication.servers.fields.sync_create_local_users.help')"
      />
    </SettingsCard>
    <template #footer="{ close }">
      <DrawerFooter @close="close" />
    </template>
  </DetailDrawer>
</template>
