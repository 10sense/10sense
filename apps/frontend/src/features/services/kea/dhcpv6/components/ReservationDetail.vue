<script setup lang="ts">
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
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
  name: reservationName,
  removal,
  applies: {
    ip_address: takes('ip_address'),
    ip_address_suffix: takes('ip_address_suffix'),
    prefix: takes('prefix'),
  },
  dependsOn: { ip_address: ['subnet'], ip_address_suffix: ['subnet'], prefix: ['subnet'] },
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <RecordHeading
        v-if="form.name"
        :name="form.name"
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
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
