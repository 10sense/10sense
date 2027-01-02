<script setup lang="ts">
import { useDefaults } from 'vuetify'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import { mdiCircle } from '@mdi/js'
import RowLink from '@/features/app/components/table/RowLink.vue'
import { isRowClick } from '@/features/app/composables/rowClick'
import { ruleName, type Rule } from './ruleListSlices'

/**
 * A rule as a card in a list (an `<li>`): its name and categories, and under
 * them what the page says about it (the default slot). A click on the card
 * opens the rule, as its name does. A rule that is off is faded.
 */
const props = defineProps<{
  rule: Rule
  /** The rule's detail view; without one the card is not clickable. */
  to?: RouteLocationRaw
  /** The rule is open in the drawer. */
  current?: boolean
  selected?: boolean
  /** A drag would drop its rules before this one. */
  dropTarget?: boolean
}>()
defineSlots<{
  default(): unknown
  /** Before the rule: its drag handle and checkbox. */
  start?(): unknown
  /** At the end of the name's line. */
  title?(): unknown
  /** After the rule: its switches. */
  end?(): unknown
}>()

useDefaults()
const router = useRouter()

function open(event: Event) {
  if (props.to !== undefined && isRowClick(event)) void router.push(props.to)
}
</script>

<template>
  <v-card
    tag="li"
    :hover="to !== undefined"
    :class="{
      'text-medium-emphasis': !rule.enabled,
      'bg-surface-light': selected,
      'border-primary border-opacity-100': current,
      'border-info border-opacity-100': dropTarget,
    }"
    :aria-current="current ? 'true' : undefined"
    v-on="to === undefined ? {} : { click: open }"
  >
    <div class="d-flex align-center ga-2 px-3 py-2">
      <slot name="start" />
      <!-- w-0: may be narrower than its longest chip, which is cut instead of the controls. -->
      <div class="flex-1-1-0 w-0">
        <div class="d-flex flex-wrap align-center ga-2 mb-1">
          <RowLink
            :to="to"
            :enabled="rule.enabled"
            class="text-break"
            >{{ ruleName(rule) }}</RowLink
          >
          <v-status-chip
            v-for="category in rule.categories"
            :key="category.id"
            :title="category.name"
          >
            <v-icon
              v-if="category.color"
              :icon="mdiCircle"
              :color="`#${category.color}`"
              start
              aria-hidden="true"
            />
            <span class="text-truncate">{{ category.name }}</span>
          </v-status-chip>
          <div
            v-if="$slots.title"
            class="ms-auto"
          >
            <slot name="title" />
          </div>
        </div>
        <slot />
      </div>
      <slot name="end" />
    </div>
  </v-card>
</template>
