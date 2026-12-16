<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { BButton, BTab, BTabs } from 'bootstrap-vue-next'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MockCardForm from '../components/MockCardForm.vue'
import { hasAdvanced, hasContent, mockRowId, type MockView } from '../types'

/** D for a mocked table row. Nothing is saved. */
const props = withDefaults(defineProps<{ view: MockView; closeTo: string; create?: boolean }>(), {
  create: false,
})
const route = useRoute()
const router = useRouter()

const id = computed(() => String(route.params.id))
const row = computed(() =>
  props.view.table?.rows.find((r) => mockRowId(props.view, r) === id.value)
)
const cards = computed(() => {
  if (props.create) return props.view.createDrawer?.() ?? []
  return row.value ? (props.view.drawer?.(row.value) ?? []) : []
})
const advanced = ref(false)
watch(id, () => {
  advanced.value = false
})
const title = computed(() => {
  if (props.create) return [props.view.create ?? []].flat()[0] ?? 'Add'
  return row.value && props.view.drawerTitle ? props.view.drawerTitle(row.value) : id.value
})
/** Cards grouped by `tab`, in order of first appearance; one group means no tabs. */
const tabs = computed(() => {
  const groups: { name: string; cards: typeof cards.value }[] = []
  for (const card of cards.value) {
    const name = card.tab ?? groups[0]?.name ?? ''
    const group = groups.find((g) => g.name === name)
    if (group) group.cards.push(card)
    else groups.push({ name, cards: [card] })
  }
  return groups
})
const readOnly = computed(() => {
  if (props.create) return props.view.drawerReadOnly === true
  const setting = props.view.drawerReadOnly
  return typeof setting === 'function' ? row.value !== undefined && setting(row.value) : !!setting
})
</script>

<template>
  <DetailDrawer
    :title="title"
    :close-to="closeTo"
  >
    <p
      v-if="!create && !row"
      class="text-body-secondary"
    >
      There is no such record.
    </p>
    <CheckField
      v-if="hasAdvanced(cards)"
      id="mock-drawer-advanced"
      v-model="advanced"
      label="Advanced"
      switch
    />
    <BTabs
      v-if="tabs.length > 1"
      nav-class="mb-3"
    >
      <BTab
        v-for="tab in tabs"
        :key="tab.name"
        :title="tab.name"
      >
        <MockCardForm
          v-for="card in tab.cards"
          :key="`${id}/${card.title}`"
          v-show="hasContent(card, advanced)"
          :card="card"
          :advanced="advanced"
        />
      </BTab>
    </BTabs>
    <template v-else>
      <MockCardForm
        v-for="card in cards"
        :key="`${id}/${card.title}`"
        v-show="hasContent(card, advanced)"
        :card="card"
        :advanced="advanced"
      />
    </template>
    <DangerZoneSection
      v-if="view.remove && row && !create"
      aria-labelledby="mock-drawer-danger"
    >
      <h2
        id="mock-drawer-danger"
        class="fs-6 fw-semibold mb-3"
      >
        Danger zone
      </h2>
      <div>
        <ConfirmingButton
          color="error"
          variant="flat"
          size="small"
          :title="view.remove.title"
          :message="view.remove.message"
          @confirm="router.push(closeTo)"
        >
          {{ view.remove.label }}
        </ConfirmingButton>
      </div>
    </DangerZoneSection>
    <template #footer="{ close }">
      <BButton
        v-if="readOnly"
        variant="outline-secondary"
        @click="close"
      >
        Close
      </BButton>
      <template v-else>
        <BButton
          variant="outline-secondary"
          @click="close"
        >
          Cancel
        </BButton>
        <BButton
          variant="primary"
          @click="close"
        >
          Save
        </BButton>
      </template>
    </template>
  </DetailDrawer>
</template>
