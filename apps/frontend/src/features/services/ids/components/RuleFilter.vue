<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import Multiselect from '@/features/app/components/multiselect'

/**
 * Filters the installed rules by metadata, as upstream's Filters list: one
 * value per property (upstream joins two of one property with a comma, which
 * matches nothing), so choosing another value of a property replaces it.
 * The properties and their values are the firewall's, shown as it names them,
 * after the rule's action and status.
 */
const props = defineProps<{ id: string; metadata: Record<string, string[]> }>()
/** The value chosen per property. */
const model = defineModel<Record<string, string>>({ required: true })

interface Choice {
  /** Tells the choices apart. */
  key: string
  property: string
  value: string
  /** Names the property and the value, e.g. "classtype: trojan-activity". */
  label: string
}

const choice = (property: string, value: string, group: string, label: string): Choice => ({
  key: `${property}/${value}`,
  property,
  value,
  label: `${group}: ${label}`,
})

const { t } = useTranslation()
/** The choices' property the list shows. */
const LABEL = 'label'

const groups = computed(() => {
  const action = t('services.intrusion_detection.rules.filter.action')
  const status = t('services.intrusion_detection.rules.filter.status')
  return [
    {
      label: action,
      choices: [
        choice('action', 'alert', action, t('services.intrusion_detection.actions.alert')),
        choice('action', 'drop', action, t('services.intrusion_detection.actions.drop')),
      ],
    },
    {
      label: status,
      choices: [
        choice('status', 'enabled', status, t('services.common.status.enabled')),
        choice('status', 'disabled', status, t('services.common.status.disabled')),
      ],
    },
    ...Object.entries(props.metadata)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([property, values]) => ({
        label: property,
        choices: values.map((value) => choice(property, value, property, value)),
      })),
  ]
})

const current = computed(() =>
  groups.value
    .flatMap((group) => group.choices)
    .filter((choice) => model.value[choice.property] === choice.value)
)

function update(chosen: Choice[]) {
  // The newest choice of a property wins.
  const next: Record<string, string> = {}
  for (const choice of chosen) next[choice.property] = choice.value
  model.value = next
}
</script>

<template>
  <!-- Escape closes the list, not the drawer around it. -->
  <div
    class="select-sm small filter"
    @keydown.esc.stop
  >
    <Multiselect
      :id="id"
      :model-value="current"
      :options="groups"
      group-values="choices"
      group-label="label"
      :group-select="false"
      track-by="key"
      :label="LABEL"
      multiple
      :close-on-select="false"
      :show-labels="false"
      :max-height="320"
      :placeholder="$t('services.intrusion_detection.rules.filter.placeholder')"
      @update:model-value="update($event as Choice[])"
    >
      <template #noResult>{{ $t('app.multiselect.no_matches') }}</template>
      <template #noOptions>{{ $t('app.multiselect.no_options') }}</template>
    </Multiselect>
  </div>
</template>

<style scoped lang="scss" src="@/features/app/components/multiselect/field.scss"></style>

<style scoped>
.filter {
  min-width: 16rem;
}
</style>
