<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { vpnPaths } from '../../paths'
import { poolModel } from '../models'
import { usePoolsStore } from '../stores/pools'

/** Drawer of an address pool (dialogPool.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = usePoolsStore()

const form = useModelForm({
  schema: poolModel,
  editor,
  id: () => props.id,
  closeTo: vpnPaths.ipsecPools,
  idPrefix: 'ipsec-pool',
  textBase: 'vpn.ipsec_pool',
})

/** The pool as loaded or last saved, by its name. */
const name = computed(() => form.saved?.name ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('vpn.ipsec_pool.title_one') : t('vpn.ipsec_pool.new')"
  >
    <FormCard>
      <CheckField
        v-bind="form.check('enabled')"
        switch
      />
      <TextField v-bind="form.text('name')" />
      <TextField v-bind="form.text('addrs')" />
      <TagSelectField v-bind="form.tags('dns')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('vpn.ipsec_pool.remove.title')"
      :message="t('vpn.ipsec_pool.remove.message')"
      :label="t('vpn.ipsec_pool.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
