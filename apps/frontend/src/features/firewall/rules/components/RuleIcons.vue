<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import {
  mdiAlert,
  mdiArrowLeft,
  mdiArrowRight,
  mdiAutoFix,
  mdiClose,
  mdiCloseCircle,
  mdiCog,
  mdiEthernet,
  mdiFlash,
  mdiHistory,
  mdiLayers,
  mdiPlay,
  mdiSitemap,
  mdiSwapHorizontal,
} from '@mdi/js'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { bucketOf, type RuleBucket } from '../../ruleList/ruleGroups'
import { shownValue, type Rule } from '../../ruleList/ruleListSlices'
import { advancedKeys } from '../models'

/**
 * A filter rule at a glance, as upstream's `ruleIcons` (filter_rule.volt):
 * its kind, action, direction, first or last match, whether it is legacy,
 * and whether it sets advanced options, each named in its title.
 */
const props = defineProps<{ rule: Rule }>()

const { t } = useTranslation()
const { label } = useFieldText('firewall.rules')

const kinds: Record<RuleBucket, { icon: string; color?: string }> = {
  automatic: { icon: mdiAutoFix, color: 'medium-emphasis' },
  floating: { icon: mdiLayers, color: 'primary' },
  group: { icon: mdiSitemap, color: 'warning' },
  interface: { icon: mdiEthernet, color: 'info' },
  defunct: { icon: mdiAlert, color: 'medium-emphasis' },
}

/** Upstream's test: a value is a default when empty or it starts so. */
const defaults = ['0', 'none', 'any', 'default', 'keep']
const isDefault = (value: string) => {
  const lower = value.trim().toLowerCase()
  return lower === '' || defaults.some((prefix) => lower.startsWith(prefix))
}

const icons = computed(() => {
  const { rule } = props
  const bucket = bucketOf(rule.rank)
  const action = rule.fields.action
  const direction = rule.fields.direction
  const advanced = advancedKeys.flatMap((key) => {
    const value = shownValue(rule, key)
    return key in rule.fields && !isDefault(value) ? [`${label(key)}: ${value}`] : []
  })
  return [
    { ...kinds[bucket], title: t(`firewall.rules.kinds.${bucket}`) },
    ...(rule.legacy
      ? [{ icon: mdiHistory, color: 'warning', title: t('firewall.rules.legacy') }]
      : []),
    action === 'block'
      ? { icon: mdiClose, color: 'error', title: shownValue(rule, 'action') }
      : action === 'reject'
        ? { icon: mdiCloseCircle, color: 'error', title: shownValue(rule, 'action') }
        : { icon: mdiPlay, color: 'success', title: shownValue(rule, 'action') },
    direction === 'in'
      ? { icon: mdiArrowRight, color: 'info', title: shownValue(rule, 'direction') }
      : direction === 'out'
        ? { icon: mdiArrowLeft, title: shownValue(rule, 'direction') }
        : { icon: mdiSwapHorizontal, title: shownValue(rule, 'direction') },
    rule.fields.quick === '0'
      ? { icon: mdiFlash, color: 'medium-emphasis', title: t('firewall.rules.last_match') }
      : { icon: mdiFlash, color: 'warning', title: t('firewall.rules.first_match') },
    advanced.length > 0
      ? {
          icon: mdiCog,
          color: 'warning',
          title: [t('firewall.rules.advanced_on'), ...advanced].join('\n'),
        }
      : { icon: mdiCog, color: 'medium-emphasis', title: t('firewall.rules.advanced_off') },
  ]
})
</script>

<template>
  <span class="d-inline-flex ga-1 text-no-wrap">
    <v-icon
      v-for="(item, index) in icons"
      :key="index"
      :icon="item.icon"
      :color="item.color"
      :title="item.title"
      :aria-label="item.title"
      role="img"
      aria-hidden="false"
      size="small"
    />
  </span>
</template>
