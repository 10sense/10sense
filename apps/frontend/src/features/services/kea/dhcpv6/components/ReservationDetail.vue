<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import { useRoute } from 'vue-router'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../../paths'
import { reservationModel, type ReservationForm } from '../models'
import {
  reservationName,
  useKeaReservations6Store,
  type ReservationPrefill,
} from '../stores/reservations'
import { useKeaSubnets6Store } from '../stores/subnets'

/**
 * Drawer of a reservation (dialogReservation6.xml); adds one without `id`,
 * starting with the values in the query (`keys`), as a lease's "Add
 * reservation" gives them. In a subnet of a dynamic prefix, a suffix takes the
 * place of the address and prefix.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const store = useKeaReservations6Store()
const { editor, removal } = store

const subnets = useKeaSubnets6Store()
onMounted(() => void subnets.list.load())

const keys = [
  'subnet',
  'ip_address',
  'ip_address_suffix',
  'prefix',
  'hostname',
  'duid',
  'hw_address',
] as const
const query = useRoute().query
// Before the drawer reads the new record.
store.prefill = Object.fromEntries(
  keys.flatMap((key) => (typeof query[key] === 'string' ? [[key, query[key]]] : []))
) as ReservationPrefill

const takes = (key: string) => (draft: ReservationForm) => !store.refusedFields(draft).includes(key)

const form = useModelForm({
  schema: reservationModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.keaDhcpv6Reservations,
  idPrefix: 'kea6-reservation',
  textBase: 'services.kea.dhcpv6.reservations',
  applies: {
    ip_address: takes('ip_address'),
    ip_address_suffix: takes('ip_address_suffix'),
    prefix: takes('prefix'),
  },
  dependsOn: { ip_address: ['subnet'], ip_address_suffix: ['subnet'], prefix: ['subnet'] },
})

/** The reservation as loaded or last saved, by its hostname, else its address. */
const name = computed(() => (form.saved ? reservationName(form.saved) : ''))

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="
      id
        ? t('services.kea.dhcpv6.reservations.title_one')
        : t('services.kea.dhcpv6.reservations.add')
    "
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <TextField v-bind="form.text('hostname')" />
      <TextField v-bind="form.text('description')" />
      <SelectField v-bind="form.select('subnet')" />
      <TextField
        v-if="form.applies('ip_address')"
        v-bind="form.text('ip_address')"
      />
      <TextField
        v-if="form.applies('ip_address_suffix')"
        v-bind="form.text('ip_address_suffix')"
      />
      <TextField
        v-if="form.applies('prefix')"
        v-bind="form.text('prefix')"
      />
      <TextField v-bind="form.text('duid')" />
      <TextField v-bind="form.text('hw_address')" />
      <TagSelectField v-bind="form.tags('domain_search')" />
      <TagSelectField v-bind="form.tags('option')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.kea.dhcpv6.reservations.remove.title')"
      :message="t('services.kea.dhcpv6.reservations.remove.message')"
      :label="t('services.kea.dhcpv6.reservations.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
