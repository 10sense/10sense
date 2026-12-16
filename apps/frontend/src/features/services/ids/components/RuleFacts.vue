<script setup lang="ts">
import { BLink } from 'bootstrap-vue-next'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import type { RuleInfo } from '../stores/rules'

/**
 * What an installed rule detects: its message, SID and revision, then its
 * metadata as the firewall names it (classtype, source, ...), and links.
 */
defineProps<{ rule: RuleInfo }>()
</script>

<template>
  <section class="card card-body mb-3">
    <h2 class="text-title-large font-weight-semibold text-break mb-3">{{ rule.message }}</h2>
    <dl class="facts mb-0">
      <div>
        <dt class="text-body-small font-weight-regular text-medium-emphasis">
          {{ $t('services.intrusion_detection.rules.fields.sid.label') }}
        </dt>
        <dd class="mb-0">
          <CopyableLabel>{{ rule.sid }}</CopyableLabel>
        </dd>
      </div>
      <div>
        <dt class="text-body-small font-weight-regular text-medium-emphasis">
          {{ $t('services.intrusion_detection.rules.fields.rev.label') }}
        </dt>
        <dd class="mb-0">
          <template v-if="rule.revision">{{ rule.revision }}</template>
          <span
            v-else
            class="text-disabled"
            >–</span
          >
        </dd>
      </div>
      <div
        v-for="[name, value] in rule.metadata"
        :key="name"
        class="wide"
      >
        <dt class="text-body-small font-weight-regular text-medium-emphasis">{{ name }}</dt>
        <dd class="mb-0 text-break pre-line">{{ value }}</dd>
      </div>
      <div
        v-if="rule.references.length > 0"
        class="wide"
      >
        <dt class="text-body-small font-weight-regular text-medium-emphasis">
          {{ $t('services.intrusion_detection.rules.references') }}
        </dt>
        <dd class="mb-0">
          <ul class="list-unstyled mb-0">
            <li
              v-for="reference in rule.references"
              :key="reference.url"
              class="text-break"
            >
              <BLink
                :href="reference.url"
                target="_blank"
                rel="noopener noreferrer"
                >{{ reference.label }}</BLink
              >
            </li>
          </ul>
        </dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.facts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem 1rem;
}

.facts .wide {
  grid-column: 1 / -1;
}

.pre-line {
  white-space: pre-line;
}
</style>
