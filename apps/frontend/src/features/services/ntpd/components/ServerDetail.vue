<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { isPoolHost, serverModel } from '../models'
import { useNtpdServersStore } from '../stores/servers'

/**
 * Drawer of a time server (a row of upstream's table on services_ntpd.php);
 * adds one without `id`. A pool.ntp.org host is always a pool, as upstream.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useNtpdServersStore()

const form = useModelForm({
  schema: serverModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.networkTimeServers,
  idPrefix: 'ntp-server',
  textBase: 'services.network_time.servers',
  name: (saved) => saved.host,
  removal,
})

const poolHost = computed(() => isPoolHost(String(form.draft?.host ?? '')))
// Upstream disables the box of such a host and sends it checked.
const pool = computed(() =>
  poolHost.value
    ? {
        ...form.check('pool'),
        modelValue: true,
        disabled: true,
        help: t('services.network_time.servers.pool_host'),
      }
    : form.check('pool')
)
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="form.name || form.drawer.title"
  >
    <SectionCard :title="$t('services.network_time.servers.sections.server')">
      <TextField v-bind="form.text('host')" />
      <CheckField v-bind="form.check('prefer')" />
      <CheckField v-bind="pool" />
      <CheckField v-bind="form.check('iburst')" />
      <CheckField v-bind="form.check('noselect')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
      :title="$t('services.network_time.servers.remove.title', { host: form.name })"
    />
  </EditorDrawer>
</template>
