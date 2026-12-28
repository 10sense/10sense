<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiClose, mdiSimOutline } from '@mdi/js'
import SelectField from '@/features/app/components/form/SelectField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import {
  planSettings,
  useServiceProvidersStore,
  type PlanSettings,
} from '../stores/serviceProviders'

/**
 * A button that opens a provider's settings to fill a modem's form in from:
 * country, provider and plan, from core's database of mobile broadband
 * providers. That loads when the popover first opens. "Fill in" emits the
 * plan's settings; nothing of the choice is stored.
 *
 * A v-menu holding a dialog, as ConfirmPopover: Escape and a click outside
 * close it, and the focus goes back to the button.
 */
const props = defineProps<{
  /** The ids of its fields: `<idPrefix>-country`, `-list` and `-plan`. */
  idPrefix: string
}>()
const emit = defineEmits<{ apply: [settings: PlanSettings] }>()

const { t } = useTranslation()
const text = useFieldText('interfaces.ppp')
const providers = useServiceProvidersStore()

const open = ref(false)
const id = computed(() => `${props.idPrefix}-template`)
const titleId = computed(() => `${id.value}-title`)

const country = ref('')
const provider = ref('')
const plan = ref('')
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
const chosen = computed(() => (plan.value === '' ? undefined : plans.value[Number(plan.value)]))
watch(country, () => {
  provider.value = ''
  plan.value = ''
})
watch(provider, () => {
  plan.value = ''
})
watch(open, (isOpen) => {
  if (isOpen) void providers.file.ensureLoaded()
})

function onOpened() {
  void nextTick(() => document.getElementById(`${props.idPrefix}-country`)?.focus())
}

function close() {
  open.value = false
  document.querySelector<HTMLElement>(`[aria-controls="${id.value}"]`)?.focus()
}

function apply() {
  if (!chosen.value) return
  emit('apply', planSettings(chosen.value))
  close()
}
</script>

<template>
  <v-menu
    :id="id"
    v-model="open"
    location="bottom start"
    :close-on-content-click="false"
    @after-enter="onOpened"
  >
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="activator"
        aria-haspopup="dialog"
        variant="text"
        :prepend-icon="mdiSimOutline"
        class="mb-4"
      >
        {{ t('interfaces.ppp.provider_template.open') }}
      </v-btn>
    </template>
    <v-card
      role="dialog"
      :aria-labelledby="titleId"
      width="384"
      class="pa-3"
    >
      <div class="d-flex align-start justify-space-between ga-3 mb-2">
        <strong :id="titleId">{{ text.section('provider') }}</strong>
        <v-btn
          variant="text"
          size="small"
          :icon="mdiClose"
          :aria-label="t('common.close')"
          @click="close"
        />
      </div>
      <SelectField
        :id="`${idPrefix}-country`"
        v-model="country"
        :label="text.label('country')"
        :help="text.help('country')"
        :options="countryOptions"
        :placeholder="providers.file.loading ? t('interfaces.ppp.loading_providers') : undefined"
        :error="providers.file.error ? t('interfaces.ppp.errors.load_providers') : undefined"
      />
      <SelectField
        v-if="country"
        :id="`${idPrefix}-list`"
        v-model="provider"
        :label="text.label('provider_list')"
        :options="providerOptions"
      />
      <SelectField
        v-if="provider"
        :id="`${idPrefix}-plan`"
        v-model="plan"
        :label="text.label('plan')"
        :help="text.help('plan')"
        :options="planOptions"
      />
      <div class="d-flex justify-end ga-2">
        <v-btn
          variant="text"
          @click="close"
        >
          {{ t('common.cancel') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="flat"
          :disabled="!chosen"
          @click="apply"
        >
          {{ t('interfaces.ppp.provider_template.apply') }}
        </v-btn>
      </div>
    </v-card>
  </v-menu>
</template>
