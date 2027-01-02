<script setup lang="ts">
import { computed, inject, ref, useId } from 'vue'
import { mdiChevronDown, mdiChevronRight, mdiCircle } from '@mdi/js'
import { listPendingKey } from '@/features/app/components/apiNotice'
import type { RuleCategory, Rule } from './ruleListSlices'

/** A group of the list: its heading and its rules, in the firewall's order. */
export interface RuleCardGroup {
  /** Stays the group's when its rules change (`groupRules`). */
  key: string
  title: string
  categories: RuleCategory[]
  /** Starts closed. */
  closed: boolean
  rules: Rule[]
}

/**
 * Rules as lists of cards (the default slot, each an `<li>`), one list per
 * group under a heading that opens and closes it. What the user opened or
 * closed stays so while the page is open, also through a search.
 */
const props = defineProps<{
  groups: RuleCardGroup[]
  /** Names the lists for screen readers. */
  caption: string
  loading?: boolean
}>()
defineSlots<{ default(props: { rule: Rule }): unknown }>()

/** Its frame has no answer of the list (`TableContainer`): no rules says nothing yet. */
const pending = inject(listPendingKey, undefined)
const id = useId()

/** The groups the user opened or closed, by key. */
const chosen = ref<Record<string, boolean>>({})
const shown = computed(() =>
  props.groups.map((group) => ({ ...group, open: chosen.value[group.key] ?? !group.closed }))
)
</script>

<template>
  <div
    role="group"
    :aria-label="caption"
    :aria-busy="loading || undefined"
    :class="{ reloading: loading && groups.length > 0 }"
  >
    <!-- Only before the first rules: with rules, they stay, dimmed. -->
    <v-skeleton-loader
      v-if="groups.length === 0 && loading"
      type="list-item-two-line@5"
    />
    <v-no-matches
      v-else-if="groups.length === 0 && !pending"
      :text="$t('app.table.no_matches')"
    />
    <section
      v-for="group in shown"
      :key="group.key"
      class="mb-4"
    >
      <h2 class="mb-1">
        <v-btn
          :id="`${id}-${group.key}`"
          :prepend-icon="group.open ? mdiChevronDown : mdiChevronRight"
          variant="text"
          class="px-1"
          :aria-expanded="group.open ? 'true' : 'false'"
          @click="chosen[group.key] = !group.open"
        >
          {{
            $t('firewall.rule_list.group_title', { name: group.title, count: group.rules.length })
          }}
          <v-icon
            v-for="category in group.categories.filter((c) => c.color)"
            :key="category.id"
            :icon="mdiCircle"
            :color="`#${category.color}`"
            size="x-small"
            class="ms-1"
            aria-hidden="true"
          />
        </v-btn>
      </h2>
      <ul
        v-if="group.open"
        class="list-none"
        :aria-labelledby="`${id}-${group.key}`"
      >
        <template
          v-for="rule in group.rules"
          :key="rule.id"
        >
          <slot :rule="rule" />
        </template>
      </ul>
    </section>
  </div>
</template>
