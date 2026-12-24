<script setup lang="ts">
import { onMounted } from 'vue'
import { mdiDownload } from '@mdi/js'
import ActionError from '@/features/app/components/ActionError.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsFields from '@/features/app/components/form/SettingsFields.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import SettingsPanel from '@/features/app/components/form/SettingsPanel.vue'
import SettingsPanelCard from '@/features/app/components/form/SettingsPanelCard.vue'
import type { SettingsModel } from '@/features/app/components/form/settingsLayout'
import TabPage from '@/features/app/components/TabPage.vue'
import { IPsecIPsecDefaults } from '@shared/api/generated/rules/ipsec'
import { logLevelKeys, settingsFields } from '../fields'
import { useIpsecSettingsStore } from '../stores/settings'

/**
 * IPsec's "Mobile & Advanced Settings": a card per tab, and per header, of
 * upstream's form, then the generated swanctl.conf to download. Saving waits
 * for IPsec's Apply.
 */
const { form, swanctl } = useIpsecSettingsStore()
onMounted(() => void form.load())

const model: SettingsModel = {
  fields: settingsFields,
  textBase: 'vpn.ipsec_settings',
  defaults: IPsecIPsecDefaults,
}
</script>

<template>
  <TabPage
    :error="form.loadError"
    :retry="form.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        skeleton
        :form="form"
        :model="model"
        id-prefix="ipsec-settings"
      >
        <SettingsCard :title="$t('vpn.ipsec_settings.sections.general')">
          <SettingsFields
            :keys="[
              'general.preferred_oldsa',
              'general.disablevpnrules',
              'general.passthrough_networks',
            ]"
          />
          <SettingsPanel :keys="['general.user_source', 'general.local_group']" />
        </SettingsCard>

        <SettingsCard
          :title="$t('vpn.ipsec_settings.sections.eap_radius')"
          :description="$t('vpn.ipsec_settings.section_descriptions.eap_radius')"
        >
          <SettingsFields
            :keys="[
              'charon.plugins.eap-radius.servers',
              'charon.plugins.eap-radius.accounting',
              'charon.plugins.eap-radius.class_group',
            ]"
          />
        </SettingsCard>

        <SettingsPanelCard
          :title="$t('vpn.ipsec_settings.sections.xauth_pam')"
          :description="$t('vpn.ipsec_settings.section_descriptions.xauth_pam')"
          :keys="[
            'charon.plugins.xauth-pam.pam_service',
            'charon.plugins.xauth-pam.session',
            'charon.plugins.xauth-pam.trim_email',
          ]"
        />

        <SettingsCard :title="$t('vpn.ipsec_settings.sections.charon')">
          <SettingsFields
            :keys="[
              'charon.make_before_break',
              'charon.install_routes',
              'charon.retry_initiate_interval',
            ]"
          />
          <SettingsPanel
            :keys="[
              'charon.max_ikev1_exchanges',
              'charon.ignore_acquire_ts',
              'charon.threads',
              'charon.ikesa_table_size',
              'charon.ikesa_table_segments',
              'charon.init_limit_half_open',
              'charon.cisco_unity',
              'charon.reqid_base',
            ]"
          />
        </SettingsCard>

        <SettingsPanelCard
          :title="$t('vpn.ipsec_settings.sections.retransmission')"
          :description="$t('vpn.ipsec_settings.section_descriptions.retransmission')"
          :keys="[
            'charon.retransmit_tries',
            'charon.retransmit_timeout',
            'charon.retransmit_base',
            'charon.retransmit_jitter',
            'charon.retransmit_limit',
          ]"
        />

        <SettingsCard :title="$t('vpn.ipsec_settings.sections.syslog')">
          <SettingsFields
            :keys="['charon.syslog.daemon.ike_name', 'charon.syslog.daemon.log_level']"
          />
        </SettingsCard>

        <SettingsPanelCard
          :title="$t('vpn.ipsec_settings.sections.log_levels')"
          :description="$t('vpn.ipsec_settings.section_descriptions.log_levels')"
          :keys="logLevelKeys"
        />

        <SettingsCard
          :title="$t('vpn.ipsec_settings.sections.attr')"
          :description="$t('vpn.ipsec_settings.section_descriptions.attr')"
        >
          <SettingsFields
            :keys="[
              'charon.plugins.attr.subnet',
              'charon.plugins.attr.dns',
              'charon.plugins.attr.nbns',
            ]"
          />
        </SettingsCard>

        <SettingsPanelCard
          :title="$t('vpn.ipsec_settings.sections.cisco_unity')"
          :keys="[
            'charon.plugins.attr.split-include',
            'charon.plugins.attr.x_28674',
            'charon.plugins.attr.x_28675',
            'charon.plugins.attr.x_28672',
            'charon.plugins.attr.x_28673',
            'charon.plugins.attr.x_28679',
          ]"
        />

        <SettingsCard
          :title="$t('vpn.ipsec_settings.sections.swanctl')"
          :description="$t('vpn.ipsec_settings.swanctl.description')"
        >
          <ActionError :action="swanctl" />
          <ConfirmingButton
            variant="tonal"
            :prepend-icon="mdiDownload"
            :title="$t('vpn.ipsec_settings.swanctl.confirm.title')"
            :message="$t('vpn.ipsec_settings.swanctl.confirm.message')"
            :confirm-label="$t('vpn.ipsec_settings.swanctl.download')"
            :loading="swanctl.busy"
            :disabled="swanctl.busy"
            @confirm="swanctl.run()"
            >{{ $t('vpn.ipsec_settings.swanctl.download') }}</ConfirmingButton
          >
        </SettingsCard>
      </SettingsForm>
    </v-form-column>
  </TabPage>
</template>
