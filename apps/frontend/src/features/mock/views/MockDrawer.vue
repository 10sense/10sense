<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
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
/** The open tab's name; the tabs open the first. */
const openTab = ref<string>()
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
      class="text-medium-emphasis"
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
    <template v-if="tabs.length > 1">
      <v-tabs
        v-model="openTab"
        class="mb-3"
      >
        <v-tab
          v-for="tab in tabs"
          :key="tab.name"
          :value="tab.name"
          :text="tab.name"
        />
      </v-tabs>
      <v-tabs-window v-model="openTab">
        <v-tabs-window-item
          v-for="tab in tabs"
          :key="tab.name"
          :value="tab.name"
        >
          <MockCardForm
            v-for="card in tab.cards"
            :key="`${id}/${card.title}`"
            v-show="hasContent(card, advanced)"
            :card="card"
            :advanced="advanced"
          />
        </v-tabs-window-item>
      </v-tabs-window>
    </template>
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
        class="text-body-large font-weight-semibold mb-3"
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
      <v-btn
        v-if="readOnly"
        variant="outlined"
        @click="close"
      >
        Close
      </v-btn>
      <template v-else>
        <v-btn
          variant="outlined"
          @click="close"
        >
          Cancel
        </v-btn>
        <v-btn
          color="primary"
          variant="flat"
          @click="close"
        >
          Save
        </v-btn>
      </template>
    </template>
  </DetailDrawer>
</template>
