<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { interfacesPaths } from '../../paths'
import { usePppRecord } from '../composables/usePppRecord'
import { modemModel, portParameters, withChosen } from '../models'
import type { PlanSettings } from '../stores/serviceProviders'
import { useModemStore } from '../stores/modem'
import PppRemoval from './PppRemoval.vue'
import ProviderConfigTemplate from './ProviderConfigTemplate.vue'

/**
 * Drawer of a modem (a link of type PPP, legacy interfaces_ppps_edit.php); adds
 * one without `id`. On one serial device, which it dials. A plan of a service
 * provider fills in what to dial and the credentials.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const text = useFieldText('interfaces.ppp')
const { editor } = useModemStore()

const form = useModelForm({
  schema: modemModel,
  editor,
  id: () => props.id,
  closeTo: interfacesPaths.pointToPoint,
  idPrefix: 'modem',
  textBase: 'interfaces.ppp',
  defaults: true,
})
const { assigned, hasPassword, remove } = usePppRecord(() => props.id, form)

const portOptions = computed(() => withChosen(form.options('port'), [form.draft?.port ?? '']))

/** A provider's plan fills in what to dial and the credentials. */
function fillIn(settings: PlanSettings) {
  form.set('phone', settings.phone)
  form.set('apn', settings.apn)
  form.set('username', settings.username)
  form.set('password', settings.password)
  // A plan without a password removes the one stored, as the legacy page empties the field.
  form.set('password_clear', settings.password === '' && hasPassword.value)
}

/** The options of mpd, all of them advanced as on the legacy page. */
const modemOptions = ['apnum', 'simpin', 'pin_wait', 'initstr', 'connect_timeout'] as const
const flags = ['vjcomp', 'tcpmssfix', 'shortseq', 'acfcomp', 'protocomp'] as const
const title = computed(() =>
  props.id ? t('interfaces.ppp.modem_title') : t('interfaces.ppp.add_modem')
)
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="title"
  >
    <SectionCard>
      <RecordHeading
        v-if="id"
        :name="id"
      />

      <SelectField
        v-bind="form.select('port')"
        :options="portOptions"
        required
      />
      <TextField v-bind="form.text('descr')" />
    </SectionCard>

    <SectionCard :title="text.section('connection')">
      <div class="d-flex justify-end">
        <ProviderConfigTemplate
          :id-prefix="form.id('provider')"
          @apply="fillIn"
        />
      </div>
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
    </SectionCard>

    <SectionCard
      collapsible
      v-bind="form.panel(...portParameters)"
      :title="text.section('parameters')"
    >
      <TextField
        v-for="field in portParameters"
        :key="field"
        v-bind="form.text(field)"
        inputmode="numeric"
      />
    </SectionCard>

    <SectionCard
      collapsible
      v-bind="form.panel(...modemOptions, 'ondemand', 'idletimeout', ...flags)"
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
    </SectionCard>

    <PppRemoval
      v-if="id"
      :id="id"
      :element-id="form.id('danger')"
      :assigned="assigned"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
