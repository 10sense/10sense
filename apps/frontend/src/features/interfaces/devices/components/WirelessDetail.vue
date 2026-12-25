<script setup lang="ts">
import { computed, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiArrowRight } from '@mdi/js'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedFields from '@/features/app/components/form/AdvancedFields.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import Notice from '@/features/app/components/Notice.vue'
import DrawerTabs from '@/features/app/components/record/DrawerTabs.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import FormGroup from '@/features/app/components/record/FormGroup.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { editPath, interfacesPaths } from '../../paths'
import { commonFields, eap, hostapd, wirelessApplies, wirelessModel } from '../models'
import { useWirelessStore } from '../stores/wireless'
import CloneWireless from './CloneWireless.vue'

/**
 * Drawer of a wireless device (dialogWireless.xml), adds one without `id`: its
 * network on one tab, the radio's settings, which the devices on a parent share,
 * on the other. Of those, one device's count: the holder's.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { list, editor, removal } = useWirelessStore()

const form = useModelForm({
  schema: wirelessModel,
  editor,
  id: () => props.id,
  closeTo: interfacesPaths.wirelessDevices,
  idPrefix: 'device-wireless',
  textBase: 'interfaces.wireless.devices',
  defaults: true,
  applies: {
    ...wirelessApplies,
    use_common: () => common.value !== 'none',
    ...Object.fromEntries(
      commonFields.map((key) => [
        key,
        () => common.value === 'held' || (common.value === 'choice' && !!form.draft?.use_common),
      ])
    ),
  },
})

const name = computed(() => form.saved?.cloneif || form.saved?.descr || '')
/** An existing device whose adapter is gone: `get` then offers no parent, but the list has it. */
const lostAdapter = computed(() => props.id !== undefined && form.saved?.if === '')
const parent = computed(
  () => form.draft?.if || list.rows.find((row) => row.id === props.id)?.parent || ''
)
const siblings = computed(() =>
  list.rows.filter((row) => row.parent === parent.value && row.id !== props.id)
)
/** Another device on the parent that holds the common settings. */
const holder = computed(() => siblings.value.find((row) => row.common))
/**
 * What the common settings tab shows: nothing before a parent is chosen, the
 * other device that holds them, this one's fields, or, when no device has them,
 * the choice to. That can also be given up when two devices have them.
 */
const common = computed(() => {
  if (parent.value === '') return 'none'
  if (holder.value) return form.draft?.use_common ? 'choice' : 'other'
  return form.saved?.use_common ? 'held' : 'choice'
})
// A new device holds them on a parent where no other does: one has to.
watch([parent, holder], ([chosen, other]) => {
  if (props.id === undefined && chosen !== '') form.set('use_common', !other)
})

const noAdapter = computed(() => form.draft !== null && form.options('if').length === 0)
const isHostapd = computed(() => form.draft !== null && hostapd(form.draft))
const isEap = computed(() => form.draft !== null && eap(form.draft))
/** With WPA the access point's 802.11 authentication is on the WPA card. */
const wepKeys = computed(() =>
  isHostapd.value
    ? (['wep.enable', 'wep.keys'] as const)
    : (['wep.enable', 'wep.keys', 'wpa.auth_algs'] as const)
)

const tabs = computed(() => [
  { id: 'network', title: t('interfaces.wireless.devices.sections.network') },
  { id: 'common', title: t('interfaces.wireless.devices.sections.common') },
])
const invalidTabs = computed(() => {
  const isCommon = (key: string) =>
    key === 'use_common' || (commonFields as readonly string[]).includes(key)
  const keys = Object.keys(form.errors).filter((key) => key !== 'if' && key !== 'descr')
  return [
    ...(keys.some((key) => !isCommon(key)) ? ['network'] : []),
    ...(keys.some(isCommon) ? ['common'] : []),
  ]
})

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('interfaces.wireless.devices.title_one') : t('interfaces.wireless.devices.add')"
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <Notice
        v-if="lostAdapter"
        variant="warning"
      >
        {{ t('interfaces.wireless.devices.lost_adapter') }}
      </Notice>
      <Notice
        v-else-if="noAdapter"
        variant="warning"
      >
        {{ t('interfaces.wireless.devices.no_adapter') }}
      </Notice>
      <TextField
        v-if="id"
        :id="form.id('if')"
        :label="t('interfaces.wireless.devices.fields.if.label')"
        :model-value="parent"
        :help="t('interfaces.wireless.devices.parent_fixed')"
        :error="form.errors.if"
        readonly
      />
      <SelectField
        v-else
        v-bind="form.select('if')"
        required
      />
      <TextField v-bind="form.text('descr')" />
    </FormCard>

    <DrawerTabs
      :id-prefix="form.id('tabs')"
      :tabs="tabs"
      :invalid="invalidTabs"
    >
      <template #network>
        <FormCard>
          <SelectField v-bind="form.select('mode')" />
          <TextField v-bind="form.text('ssid')" />
          <AdvancedFields v-bind="form.panel('hidessid', 'apbridge', 'wme', 'pureg', 'puren')">
            <CheckField
              v-if="form.applies('hidessid')"
              v-bind="form.check('hidessid')"
            />
            <CheckField
              v-if="form.applies('apbridge')"
              v-bind="form.check('apbridge')"
            />
            <CheckField v-bind="form.check('wme')" />
            <CheckField v-bind="form.check('pureg')" />
            <CheckField v-bind="form.check('puren')" />
          </AdvancedFields>
        </FormCard>

        <FormCard
          v-if="form.applies('wpa.enable')"
          :title="t('interfaces.wireless.devices.sections.wpa')"
        >
          <CheckField v-bind="form.check('wpa.enable')" />
          <SelectField
            v-if="form.applies('wpa.wpa_key_mgmt')"
            v-bind="form.select('wpa.wpa_key_mgmt')"
          />
          <template v-if="form.applies('wpa.wpa_eap_method')">
            <SelectField v-bind="form.select('wpa.wpa_eap_method')" />
            <SelectField v-bind="form.select('wpa.wpa_eap_p2_auth')" />
            <TextField v-bind="form.text('wpa.identity')" />
          </template>
          <TextField
            v-if="form.applies('wpa.passphrase')"
            v-bind="form.text('wpa.passphrase')"
            :label="
              isEap
                ? t('interfaces.wireless.devices.eap_password')
                : t('interfaces.wireless.devices.fields.wpa_passphrase.label')
            "
            :help="isEap ? undefined : t('interfaces.wireless.devices.fields.wpa_passphrase.help')"
            type="password"
          />
          <template v-if="form.applies('wpa.wpa_eap_method')">
            <SelectField v-bind="form.select('wpa.wpa_eap_cacertref')" />
            <SelectField v-bind="form.select('wpa.wpa_eap_cltcertref')" />
          </template>
          <SelectField
            v-if="form.applies('wpa.wpa_mode')"
            v-bind="form.select('wpa.wpa_mode')"
          />
          <SelectField
            v-if="form.applies('wpa.wpa_pairwise')"
            v-bind="form.select('wpa.wpa_pairwise')"
          />
          <SelectField
            v-if="isHostapd"
            v-bind="form.select('wpa.auth_algs')"
          />
          <CheckField
            v-if="form.applies('wpa.ieee8021x')"
            v-bind="form.check('wpa.ieee8021x')"
          />
          <TextField
            v-if="form.applies('auth_server_addr')"
            v-bind="form.text('auth_server_addr')"
          />
          <TextField
            v-if="form.applies('auth_server_port')"
            v-bind="form.text('auth_server_port')"
            inputmode="numeric"
          />
          <TextField
            v-if="form.applies('auth_server_shared_secret')"
            v-bind="form.text('auth_server_shared_secret')"
            type="password"
          />
          <AdvancedFields
            v-bind="form.panel('wpa.wpa_group_rekey', 'wpa.wpa_gmk_rekey', 'wpa.wpa_strict_rekey')"
          >
            <TextField
              v-if="form.applies('wpa.wpa_group_rekey')"
              v-bind="form.text('wpa.wpa_group_rekey')"
              inputmode="numeric"
            />
            <TextField
              v-if="form.applies('wpa.wpa_gmk_rekey')"
              v-bind="form.text('wpa.wpa_gmk_rekey')"
              inputmode="numeric"
            />
            <CheckField
              v-if="form.applies('wpa.wpa_strict_rekey')"
              v-bind="form.check('wpa.wpa_strict_rekey')"
            />
          </AdvancedFields>
        </FormCard>

        <FormCard
          collapsible
          v-bind="form.panel(...wepKeys)"
          :title="t('interfaces.wireless.devices.sections.wep')"
        >
          <CheckField v-bind="form.check('wep.enable')" />
          <TextAreaField
            v-if="form.applies('wep.keys')"
            v-bind="form.text('wep.keys')"
            :rows="2"
            monospace
          />
          <!-- With WPA the access point's own, above. -->
          <SelectField
            v-if="!isHostapd && form.applies('wpa.auth_algs')"
            v-bind="form.select('wpa.auth_algs')"
          />
        </FormCard>
      </template>

      <template #common>
        <!-- Two others hold them: the firewall refuses every save until one gives them up. -->
        <Notice
          v-if="common === 'other' && form.errors.use_common"
          variant="danger"
          class="mt-2"
        >
          {{ form.errors.use_common }}
        </Notice>
        <Notice
          v-if="common === 'other' && holder"
          class="mt-2"
        >
          {{ t('interfaces.wireless.devices.common.other', { name: holder.device, parent }) }}
          <template #actions>
            <v-btn
              :to="editPath(interfacesPaths.wirelessDevices, holder.id)"
              :prepend-icon="mdiArrowRight"
              size="small"
            >
              {{ t('interfaces.wireless.devices.common.open', { name: holder.device }) }}
            </v-btn>
          </template>
        </Notice>
        <FormCard v-else>
          <p
            v-if="common === 'none'"
            class="text-medium-emphasis mb-0"
          >
            {{ t('interfaces.wireless.devices.common.choose_parent') }}
          </p>
          <p
            v-else-if="common === 'held'"
            class="text-medium-emphasis"
          >
            {{ t('interfaces.wireless.devices.common.held', { parent }) }}
          </p>
          <CheckField
            v-if="common === 'choice'"
            v-bind="form.check('use_common')"
            :help="t('interfaces.wireless.devices.common.unheld', { parent })"
          />
          <template v-if="form.applies('standard')">
            <SelectField v-bind="form.select('standard')" />
            <TextField
              v-bind="form.text('channel')"
              inputmode="numeric"
            />
            <TextField
              v-bind="form.text('txpower')"
              :suffix="t('interfaces.wireless.devices.fields.txpower.suffix')"
              inputmode="numeric"
            />
            <SelectField v-bind="form.select('protmode')" />
            <FormGroup :title="t('interfaces.wireless.devices.sections.regulatory')">
              <SelectField v-bind="form.select('regdomain')" />
              <SelectField v-bind="form.select('regcountry')" />
              <SelectField v-bind="form.select('reglocation')" />
            </FormGroup>
            <FormGroup :title="t('interfaces.wireless.devices.sections.antennas')">
              <SelectField v-bind="form.select('txantenna')" />
              <SelectField v-bind="form.select('rxantenna')" />
            </FormGroup>
          </template>
        </FormCard>
      </template>
    </DrawerTabs>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('interfaces.wireless.devices.remove.title')"
      :message="t('interfaces.wireless.devices.remove.message')"
      :label="t('interfaces.wireless.devices.remove.label')"
      @confirm="remove(id)"
    >
      <template
        v-if="common === 'held' && siblings.length > 0"
        #default
      >
        {{ t('interfaces.wireless.devices.remove.holder', { parent }) }}
      </template>
    </RecordRemoval>

    <template #actions>
      <CloneWireless
        v-if="id && form.saved"
        :key="id"
        :source="{ id, device: name, form: form.saved }"
        :parent="parent"
        :common="form.saved.use_common"
        :disabled="lostAdapter || form.dirty || editor.saving"
        :hint="
          lostAdapter
            ? t('interfaces.wireless.devices.clone.lost_adapter_hint')
            : t('interfaces.wireless.devices.clone.unsaved_hint')
        "
      />
    </template>
  </EditorDrawer>
</template>
