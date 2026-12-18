<script setup lang="ts">
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import type { RuleInfo } from '../stores/rules'

/**
 * What an installed rule detects: its message, SID and revision, then its
 * metadata as the firewall names it (classtype, source, ...), and links.
 */
defineProps<{ rule: RuleInfo }>()
</script>

<template>
  <section class="border rounded pa-4 mb-3">
    <h2 class="text-title-large font-weight-semibold text-break mb-3">{{ rule.message }}</h2>
    <v-row
      tag="dl"
      dense
      class="mb-0"
    >
      <v-col
        tag="div"
        cols="6"
      >
        <dt class="text-body-small font-weight-regular text-medium-emphasis">
          {{ $t('services.intrusion_detection.rules.fields.sid.label') }}
        </dt>
        <dd>
          <CopyableLabel>{{ rule.sid }}</CopyableLabel>
        </dd>
      </v-col>
      <v-col
        tag="div"
        cols="6"
      >
        <dt class="text-body-small font-weight-regular text-medium-emphasis">
          {{ $t('services.intrusion_detection.rules.fields.rev.label') }}
        </dt>
        <dd>
          <template v-if="rule.revision">{{ rule.revision }}</template>
          <span
            v-else
            class="text-disabled"
            >–</span
          >
        </dd>
      </v-col>
      <v-col
        tag="div"
        cols="12"
        v-for="[name, value] in rule.metadata"
        :key="name"
      >
        <dt class="text-body-small font-weight-regular text-medium-emphasis">{{ name }}</dt>
        <dd class="text-break text-pre-line">{{ value }}</dd>
      </v-col>
      <v-col
        tag="div"
        cols="12"
        v-if="rule.references.length > 0"
      >
        <dt class="text-body-small font-weight-regular text-medium-emphasis">
          {{ $t('services.intrusion_detection.rules.references') }}
        </dt>
        <dd>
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
        </dd>
      </v-col>
    </v-row>
  </section>
</template>
