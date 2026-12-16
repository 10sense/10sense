<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'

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

const choices = computed(() => groups.value.flatMap((group) => group.choices))
/** The groups' names as subheaders, then their choices. */
const items = computed(() =>
  groups.value.flatMap(({ label, choices }) => [
    { type: 'subheader' as const, title: label },
    ...choices,
  ])
)
const current = computed(() =>
  choices.value
    .filter((choice) => model.value[choice.property] === choice.value)
    .map(({ key }) => key)
)

/** Takes the keys in the order chosen: the newest choice of a property wins. */
function update(keys: string[]) {
  const next: Record<string, string> = {}
  for (const key of keys) {
    const choice = choices.value.find((c) => c.key === key)
    if (choice) next[choice.property] = choice.value
  }
  model.value = next
}
</script>

<template>
  <!-- Escape closes the list, not the drawer around it. -->
  <div
    class="filter"
    @keydown.esc.stop
  >
    <v-autocomplete
      :id="id"
      :model-value="current"
      :items="items"
      item-title="label"
      item-value="key"
      :placeholder="$t('services.intrusion_detection.rules.filter.placeholder')"
      :no-data-text="$t('app.multiselect.no_matches')"
      multiple
      chips
      hide-details
      @update:model-value="update"
    >
      <template #chip="{ props: chipProps, internalItem: item }">
        <v-chip
          v-bind="chipProps"
          :close-label="$t('app.multiselect.remove', { value: item.title })"
          closable
        />
      </template>
    </v-autocomplete>
  </div>
</template>

<style scoped>
.filter {
  min-width: 16rem;
}
</style>
