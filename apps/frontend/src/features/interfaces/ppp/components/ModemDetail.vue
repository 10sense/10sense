<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import RecordForm from '@/features/app/components/record/RecordForm.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { interfacesPaths } from '../../paths'
import { usePppRecord } from '../composables/usePppRecord'
import { modemModel, portParameters, withChosen } from '../models'
import { planSettings, useServiceProvidersStore } from '../stores/serviceProviders'
import { usePppStore } from '../stores/ppp'
import PppRemoval from './PppRemoval.vue'

/**
 * Drawer of a modem (a link of type PPP, legacy interfaces_ppps_edit.php); adds
 * one without `id`. On one serial device, which it dials. A plan of a service
 * provider fills in what to dial and the credentials.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const text = useFieldText('interfaces.ppp')
const { modemEditor } = usePppStore()
const providers = useServiceProvidersStore()

const form = useRecordForm({
  schema: modemModel,
  editor: modemEditor,
  id: () => props.id,
  closeTo: interfacesPaths.pointToPoint,
  idPrefix: 'modem',
  textBase: 'interfaces.ppp',
})
const { assigned, hasPassword, remove } = usePppRecord(() => props.id, form)

const portOptions = computed(() => withChosen(form.options('port'), [form.draft?.port ?? '']))

// The service provider picker: it fills in the form, and is not stored.
const country = ref('')
const provider = ref('')
const plan = ref('')
onMounted(() => void providers.load())
const countryOptions = computed(() =>
  providers.countries.map(({ code, name }) => ({ value: code, label: name }))
)
const providerOptions = computed(() =>
  providers.providers(country.value).map((name) => ({ value: name, label: name }))
)
const plans = computed(() => providers.plans(country.value, provider.value))
const planOptions = computed(() =>
  plans.value.map((entry, i) => ({
    value: `${i}`,
    label: entry.cdma ? `${entry.name} (CDMA)` : `${entry.name} (${entry.apn})`,
  }))
)
watch(country, () => {
  provider.value = ''
  plan.value = ''
})
watch(provider, () => {
  plan.value = ''
})
watch(plan, (index) => {
  const chosen = plans.value[Number(index)]
  if (index === '' || !chosen) return
  const settings = planSettings(chosen)
  form.set('phone', settings.phone)
  form.set('apn', settings.apn)
  form.set('username', settings.username)
  form.set('password', settings.password)
  // A plan without a password removes the one stored, as the legacy page empties the field.
  form.set('password_clear', settings.password === '' && hasPassword.value)
})

/** The options of mpd, all of them advanced as on the legacy page. */
const modemOptions = ['apnum', 'simpin', 'pin_wait', 'initstr', 'connect_timeout'] as const
const flags = ['vjcomp', 'tcpmssfix', 'shortseq', 'acfcomp', 'protocomp'] as const
const title = computed(() =>
  props.id ? t('interfaces.ppp.modem_title') : t('interfaces.ppp.add_modem')
)
</script>

<template>
  <RecordForm
    :form="form"
    :title="title"
  >
    <FormCard>
      <RecordHeading
        v-if="id"
        :name="id"
      />
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
      <SelectField
        v-bind="form.select('port')"
        :options="portOptions"
        required
      />
      <TextField v-bind="form.text('descr')" />
    </FormCard>

    <FormCard :title="text.section('provider')">
      <SelectField
        :id="form.id('country')"
        v-model="country"
        :label="text.label('country')"
        :help="text.help('country')"
        :options="countryOptions"
        :placeholder="providers.file.loading ? t('interfaces.ppp.loading_providers') : undefined"
        :error="providers.file.error ? t('interfaces.ppp.errors.load_providers') : undefined"
      />
      <SelectField
        v-if="country"
        :id="form.id('provider_list')"
        v-model="provider"
        :label="text.label('provider_list')"
        :options="providerOptions"
      />
      <SelectField
        v-if="provider"
        :id="form.id('plan')"
        v-model="plan"
        :label="text.label('plan')"
        :help="text.help('plan')"
        :options="planOptions"
      />
    </FormCard>

    <FormCard :title="text.section('connection')">
      <TextField
        v-bind="form.text('phone')"
        required
      />
      <TextField v-bind="form.text('apn')" />
      <TextField v-bind="form.text('username')" />
      <TextField
        v-bind="form.text('password')"
        type="password"
        :placeholder="hasPassword ? t('interfaces.ppp.keep_password') : undefined"
      />
      <!-- An empty field keeps the password; a modem's is optional, so it can go. -->
      <CheckField
        v-if="hasPassword && !form.draft?.password"
        v-bind="form.check('password_clear')"
      />
    </FormCard>

    <FormCard
      v-if="form.advanced"
      :title="text.section('parameters')"
    >
      <TextField
        v-for="field in portParameters"
        :key="field"
        v-bind="form.text(field)"
        inputmode="numeric"
      />
    </FormCard>

    <FormCard
      v-if="form.advanced"
      :title="text.section('advanced')"
    >
      <TextField
        v-for="key in modemOptions"
        :key="key"
        v-bind="form.text(key)"
      />
      <CheckField v-bind="form.check('ondemand')" />
      <TextField
        v-bind="form.text('idletimeout')"
        inputmode="numeric"
      />
      <CheckField
        v-for="key in flags"
        :key="key"
        v-bind="form.check(key)"
      />
    </FormCard>

    <PppRemoval
      v-if="id"
      :id="id"
      :element-id="form.id('danger')"
      :assigned="assigned"
      @confirm="remove(id)"
    />
  </RecordForm>
</template>
