<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BDropdown, BDropdownDivider, BDropdownItemButton } from 'bootstrap-vue-next'
import TextField from '@/features/app/components/form/TextField.vue'
import type { CustomFieldProps } from '@/features/app/components/form/customField'
import type { Duids } from '@shared/zod/interfaces/settings.dto'

/**
 * The system's DHCPv6 DUID, with upstream's links under the field as a menu
 * before it: insert the DUID in use or a new one of a type, or clear it. A
 * DUID the firewall did not offer has no entry.
 */
const props = defineProps<CustomFieldProps & { duids: Duids }>()

const { t } = useTranslation()
const inserts = computed(() =>
  [
    { id: 'current', label: t('interfaces.settings.duid.current'), duid: props.duids.current },
    { id: 'llt', label: t('interfaces.settings.duid.llt'), duid: props.duids.llt },
    { id: 'll', label: t('interfaces.settings.duid.ll'), duid: props.duids.ll },
    { id: 'uuid', label: t('interfaces.settings.duid.uuid'), duid: props.duids.uuid },
    { id: 'en', label: t('interfaces.settings.duid.en'), duid: props.duids.en },
  ].filter((item): item is typeof item & { duid: string } => Boolean(item.duid))
)
</script>

<template>
  <TextField
    :id="id"
    :model-value="value"
    :label="label"
    :help="help"
    :required="required"
    :valid="valid"
    :error="error"
    @update:model-value="update"
  >
    <template #prepend>
      <BDropdown
        variant="outline-secondary"
        placement="bottom-start"
        :text="$t('interfaces.settings.duid.insert')"
      >
        <BDropdownItemButton
          v-for="item in inserts"
          :key="item.id"
          @click="update(item.duid)"
        >
          {{ item.label }}
        </BDropdownItemButton>
        <BDropdownDivider v-if="inserts.length > 0" />
        <BDropdownItemButton
          :disabled="value === ''"
          @click="update('')"
        >
          {{ $t('interfaces.settings.duid.clear') }}
        </BDropdownItemButton>
      </BDropdown>
    </template>
  </TextField>
</template>
