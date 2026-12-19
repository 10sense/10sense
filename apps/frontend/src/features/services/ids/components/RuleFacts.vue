<script setup lang="ts">
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import type { RuleInfo } from '../stores/rules'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'

/**
 * What an installed rule detects: its message, SID and revision, then its
 * metadata as the firewall names it (classtype, source, ...), and links.
 */
defineProps<{ rule: RuleInfo }>()
</script>

<template>
  <section class="border rounded pa-4 mb-3">
    <h2 class="text-title-large font-weight-semibold text-break mb-3">{{ rule.message }}</h2>
    <FactList>
      <FactItem :label="$t('services.intrusion_detection.rules.fields.sid.label')">
        <CopyableLabel>{{ rule.sid }}</CopyableLabel>
      </FactItem>
      <FactItem :label="$t('services.intrusion_detection.rules.fields.rev.label')">
        <template v-if="rule.revision">{{ rule.revision }}</template>
        <span
          v-else
          class="text-disabled"
          >–</span
        >
      </FactItem>
      <FactItem
        v-for="[name, value] in rule.metadata"
        :key="name"
        :label="name"
        wide
        ><span class="text-pre-wrap">{{ value }}</span></FactItem
      >
      <FactItem
        v-if="rule.references.length > 0"
        :label="$t('services.intrusion_detection.rules.references')"
        wide
      >
        <ul class="list-none mb-0">
          <li
            v-for="reference in rule.references"
            :key="reference.url"
            class="text-break"
          >
            <a
              :href="reference.url"
              target="_blank"
              rel="noopener noreferrer"
              >{{ reference.label }}</a
            >
          </li>
        </ul>
      </FactItem>
    </FactList>
  </section>
</template>
