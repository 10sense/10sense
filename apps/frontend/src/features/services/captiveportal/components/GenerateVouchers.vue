<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import Notice from '@/features/app/components/Notice.vue'
import { useActionError } from '@/features/app/composables/useActionError'
import { useCloseAfter } from '@/features/app/composables/useCloseAfter'
import { useFormChecks } from '@/features/app/composables/useFormChecks'
import { settingsPaths } from '@/features/settings/paths'
import { servicesPaths } from '../../paths'
import { useCaptivePortalVouchersStore } from '../stores/vouchers'

/**
 * Generates a batch of vouchers, as upstream's dialog: the firewall answers
 * with their passwords, once, and the store saves them as CSV. The page under
 * the drawer loads the voucher servers, with its list.
 */
const { t } = useTranslation()
const store = useCaptivePortalVouchersStore()
const closeAfter = useCloseAfter(servicesPaths.captivePortalVouchers)
onMounted(() => {
  // The page asked before the drawer opened, and got no answer.
  if (store.providers.error && !store.providers.loading) void store.list.load()
})

/**
 * The page's voucher server as the drawer opens, then the user's choice. When it
 * is gone, the user chooses again: the page goes over to another one by itself.
 */
const picked = ref('')
watch(
  () => store.provider,
  (name) => {
    if (!picked.value) picked.value = name
  },
  { immediate: true }
)
const server = computed({
  get: () => (store.providers.data?.includes(picked.value) ? picked.value : ''),
  set(name) {
    picked.value = name
    store.choose(name)
  },
})

const CUSTOM = 'custom'
const HOUR = 3600
const DAY = 24 * HOUR

const validityOptions = computed(() => [
  { value: String(4 * HOUR), label: t('services.captive_portal.vouchers.durations.hours_4') },
  { value: String(8 * HOUR), label: t('services.captive_portal.vouchers.durations.hours_8') },
  { value: String(DAY), label: t('services.captive_portal.vouchers.durations.day_1') },
  { value: String(2 * DAY), label: t('services.captive_portal.vouchers.durations.days_2') },
  { value: String(3 * DAY), label: t('services.captive_portal.vouchers.durations.days_3') },
  { value: String(4 * DAY), label: t('services.captive_portal.vouchers.durations.days_4') },
  { value: String(5 * DAY), label: t('services.captive_portal.vouchers.durations.days_5') },
  { value: String(6 * DAY), label: t('services.captive_portal.vouchers.durations.days_6') },
  { value: String(7 * DAY), label: t('services.captive_portal.vouchers.durations.week_1') },
  { value: String(14 * DAY), label: t('services.captive_portal.vouchers.durations.weeks_2') },
  { value: CUSTOM, label: t('services.captive_portal.vouchers.durations.custom_minutes') },
])
const expiryOptions = computed(() => [
  { value: '0', label: t('services.captive_portal.vouchers.durations.never') },
  { value: String(6 * HOUR), label: t('services.captive_portal.vouchers.durations.hours_6') },
  { value: String(12 * HOUR), label: t('services.captive_portal.vouchers.durations.hours_12') },
  { value: String(DAY), label: t('services.captive_portal.vouchers.durations.day_1') },
  { value: String(2 * DAY), label: t('services.captive_portal.vouchers.durations.days_2') },
  { value: String(3 * DAY), label: t('services.captive_portal.vouchers.durations.days_3') },
  { value: String(7 * DAY), label: t('services.captive_portal.vouchers.durations.week_1') },
  { value: String(14 * DAY), label: t('services.captive_portal.vouchers.durations.weeks_2') },
  { value: String(21 * DAY), label: t('services.captive_portal.vouchers.durations.weeks_3') },
  // Upstream's months are four weeks.
  { value: String(28 * DAY), label: t('services.captive_portal.vouchers.durations.month_1') },
  { value: String(56 * DAY), label: t('services.captive_portal.vouchers.durations.months_2') },
  { value: String(84 * DAY), label: t('services.captive_portal.vouchers.durations.months_3') },
  { value: CUSTOM, label: t('services.captive_portal.vouchers.durations.custom_hours') },
])
const countOptions = computed(() => [
  ...['1', '5', '10', '25', '50', '100', '250'].map((value) => ({ value, label: value })),
  { value: CUSTOM, label: t('services.captive_portal.vouchers.generate.custom') },
])
const providerOptions = computed(() =>
  (store.providers.data ?? []).map((name) => ({ value: name, label: name }))
)

const validity = ref(String(4 * HOUR))
const validityMinutes = ref('')
const expiry = ref('0')
const expiryHours = ref('')
const count = ref('10')
const customCount = ref('')
const group = ref('')

// Provides `dirty` to the drawer. The voucher server is not among the values: it is the
// page's choice, which closing the drawer keeps.
const values = computed(() => ({
  validity: validity.value,
  validityMinutes: validityMinutes.value,
  expiry: expiry.value,
  expiryHours: expiryHours.value,
  count: count.value,
  customCount: customCount.value,
  group: group.value,
}))
useFormChecks({
  values,
  saved: values.value,
  validator: null,
  verify: () => undefined,
  validations: ref({}),
})

/** A whole number from `min` to `max`, else null. */
const whole = (text: string, min: number, max = Number.MAX_SAFE_INTEGER) => {
  const value = Number(text.trim())
  return text.trim() !== '' && Number.isInteger(value) && value >= min && value <= max
    ? value
    : null
}

const validitySeconds = computed(() =>
  validity.value === CUSTOM ? (whole(validityMinutes.value, 1) ?? 0) * 60 : Number(validity.value)
)
const expirySeconds = computed(() =>
  expiry.value === CUSTOM ? (whole(expiryHours.value, 1) ?? 0) * HOUR : Number(expiry.value)
)
// Upstream generates from 1 to 10000 at once.
const countValue = computed(() =>
  count.value === CUSTOM ? whole(customCount.value, 1, 10_000) : Number(count.value)
)

const errors = computed(() => ({
  validityMinutes:
    validity.value === CUSTOM && validityMinutes.value !== '' && !validitySeconds.value
      ? t('services.captive_portal.vouchers.generate.errors.minutes')
      : undefined,
  expiryHours:
    expiry.value === CUSTOM && expiryHours.value !== '' && !expirySeconds.value
      ? t('services.captive_portal.vouchers.generate.errors.hours')
      : undefined,
  customCount:
    count.value === CUSTOM && customCount.value !== '' && countValue.value === null
      ? t('services.captive_portal.vouchers.generate.errors.count')
      : undefined,
}))
const ready = computed(
  () =>
    !!server.value &&
    validitySeconds.value > 0 &&
    (expiry.value !== CUSTOM || expirySeconds.value > 0) &&
    countValue.value !== null &&
    group.value.trim() !== ''
)

// The form, which shows the error, is not there without the voucher servers.
const { error: saveError } = useActionError(store.generate, () => !!store.providers.data)
/** `FormDrawer`'s view of the generation: nothing to load but the voucher servers. */
const editor = computed(() => ({
  detail: store.providers.data ? {} : null,
  // Asking for them again, as every load of the list does, leaves the form in
  // place, also when that fails: the page under the drawer says so.
  loading: store.providers.loading && !store.providers.data,
  loadError: store.providers.data ? null : store.providers.error,
  validations: {},
  saving: store.generate.busy,
  saveError: saveError.value,
}))

async function submit() {
  if (!ready.value || countValue.value === null) return
  const request = {
    server: server.value,
    count: countValue.value,
    validity: validitySeconds.value,
    expiresIn: expirySeconds.value,
    group: group.value.trim(),
  }
  await closeAfter(() => store.generate.run(request))
}
</script>

<template>
  <FormDrawer
    :title="$t('services.captive_portal.vouchers.add')"
    :close-to="servicesPaths.captivePortalVouchers"
    form-id="captive-portal-vouchers-generate"
    :editor="editor"
    :save="{ blocked: !ready }"
    :save-hint="ready ? undefined : $t('services.captive_portal.vouchers.generate.hint')"
    @submit="submit"
  >
    <Notice
      v-if="store.providers.data && !store.provider"
      variant="warning"
    >
      {{ $t('services.captive_portal.vouchers.no_providers') }}
      <router-link :to="settingsPaths.authenticationServers">{{
        $t('services.captive_portal.vouchers.servers_link')
      }}</router-link>
    </Notice>
    <section
      v-else
      class="border rounded pa-4 mb-3"
    >
      <TextField
        id="captive-portal-vouchers-generate-group"
        v-model="group"
        :label="$t('services.captive_portal.vouchers.generate.fields.group.label')"
        :help="$t('services.captive_portal.vouchers.generate.fields.group.help')"
        :placeholder="$t('app.form.required_placeholder')"
        required
      />
      <SelectField
        v-if="providerOptions.length > 1 || !server"
        id="captive-portal-vouchers-generate-provider"
        v-model="server"
        :label="$t('services.captive_portal.vouchers.generate.fields.provider.label')"
        :options="providerOptions"
        required
      />
      <SelectField
        id="captive-portal-vouchers-generate-validity"
        v-model="validity"
        :label="$t('services.captive_portal.vouchers.generate.fields.validity.label')"
        :help="$t('services.captive_portal.vouchers.generate.fields.validity.help')"
        :options="validityOptions"
        required
      />
      <TextField
        v-if="validity === CUSTOM"
        id="captive-portal-vouchers-generate-validity-minutes"
        v-model="validityMinutes"
        :label="$t('services.captive_portal.vouchers.generate.fields.validity_minutes.label')"
        :placeholder="$t('app.form.required_placeholder')"
        inputmode="numeric"
        required
        :error="errors.validityMinutes"
      />
      <SelectField
        id="captive-portal-vouchers-generate-expiry"
        v-model="expiry"
        :label="$t('services.captive_portal.vouchers.generate.fields.expiry.label')"
        :help="$t('services.captive_portal.vouchers.generate.fields.expiry.help')"
        :options="expiryOptions"
        required
      />
      <TextField
        v-if="expiry === CUSTOM"
        id="captive-portal-vouchers-generate-expiry-hours"
        v-model="expiryHours"
        :label="$t('services.captive_portal.vouchers.generate.fields.expiry_hours.label')"
        :placeholder="$t('app.form.required_placeholder')"
        inputmode="numeric"
        required
        :error="errors.expiryHours"
      />
      <SelectField
        id="captive-portal-vouchers-generate-count"
        v-model="count"
        :label="$t('services.captive_portal.vouchers.generate.fields.count.label')"
        :options="countOptions"
        required
      />
      <TextField
        v-if="count === CUSTOM"
        id="captive-portal-vouchers-generate-custom-count"
        v-model="customCount"
        :label="$t('services.captive_portal.vouchers.generate.fields.custom_count.label')"
        :placeholder="$t('app.form.required_placeholder')"
        inputmode="numeric"
        required
        :error="errors.customCount"
      />
    </section>
  </FormDrawer>
</template>
