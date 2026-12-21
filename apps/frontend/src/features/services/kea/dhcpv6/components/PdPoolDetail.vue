<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../../paths'
import { pdPoolModel, type PdPoolForm } from '../models'
import { pdPoolName, useKeaPdPoolsStore } from '../stores/pdPools'
import { useKeaSubnets6Store } from '../stores/subnets'

/**
 * Drawer of a prefix delegation pool (dialogPDPool6.xml); adds one without
 * `id`. In a subnet of a dynamic prefix, the pool delegates from that prefix,
 * so it has none of its own.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useKeaPdPoolsStore()
const subnets = useKeaSubnets6Store()
onMounted(() => {
  if (subnets.list.empty === null) void subnets.list.load()
})

const staticPrefix = (draft: PdPoolForm) =>
  !subnets.list.rows.some((subnet) => subnet.id === draft.subnet && subnet.dynamicPrefix)

const form = useModelForm({
  schema: pdPoolModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.keaDhcpv6PdPools,
  idPrefix: 'kea6-pd-pool',
  textBase: 'services.kea.dhcpv6.pd_pools',
  applies: { prefix: staticPrefix, prefix_len: staticPrefix },
})

/** The pool as loaded or last saved, by its prefix, else its description. */
const name = computed(() => (form.saved ? pdPoolName(form.saved) : ''))

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="
      id ? t('services.kea.dhcpv6.pd_pools.title_one') : t('services.kea.dhcpv6.pd_pools.add')
    "
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <TextField
        v-if="form.applies('prefix')"
        v-bind="form.text('prefix')"
      />
      <TextField v-bind="form.text('description')" />
      <SelectField v-bind="form.select('subnet')" />
      <TextField
        v-if="form.applies('prefix_len')"
        v-bind="form.text('prefix_len')"
        inputmode="numeric"
      />
      <TextField
        v-bind="form.text('delegated_len')"
        inputmode="numeric"
      />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.kea.dhcpv6.pd_pools.remove.title')"
      :message="t('services.kea.dhcpv6.pd_pools.remove.message')"
      :label="t('services.kea.dhcpv6.pd_pools.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
