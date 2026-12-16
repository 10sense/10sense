<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import RecordForm from '@/features/app/components/record/RecordForm.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useRecordDrawer } from '@/features/app/composables/useRecordDrawer'
import { useMessage } from '@/lib/useMessage'
import { memberStatus } from '../memberStatus'
import { routingPaths } from '../paths'
import { MAX_TIERS, useGatewayGroupsStore } from '../stores/gatewayGroups'
import { useGatewaysStore } from '../stores/gateways'
import { mdiClose, mdiPlus } from '@mdi/js'

/**
 * Drawer of a gateway group (upstream's dialogEditGatewayGroup.xml); adds one
 * without `id`. Its five tier multi-selects are shown as one list per tier in
 * use. The firewall checks the group as it is edited.
 */
const props = defineProps<{ id?: string }>()

const text = useFieldText('routing.gateway_groups')
const { t } = useTranslation()
const { render } = useMessage()
const { editor, removal } = useGatewayGroupsStore()
const gatewaysStore = useGatewaysStore()

const record = useRecordDrawer({
  editor,
  id: () => props.id,
  closeTo: routingPaths.gatewayGroups,
})
const { draft, errors } = record
/** A field the firewall requires (`Required` in GatewayGroups.xml). */
const required = (key: string) => record.required.value.includes(key)

/** What `RecordForm` frames. */
const form = {
  get draft() {
    return draft.value
  },
  get invalid() {
    return record.invalid.value
  },
  get pending() {
    return record.pending.value
  },
  editor,
  closeTo: routingPaths.gatewayGroups,
  id: (part: string) => `group-${part}`,
  save: record.save,
}

// For the members' status dots.
onMounted(() => void gatewaysStore.list.load())

const assigned = computed(() => new Set(draft.value?.tiers.flat()))
const unassigned = computed(
  () => editor.detail?.options.gateways.filter((o) => !assigned.value.has(o.value)) ?? []
)
const canAddTier = computed(
  () =>
    !!draft.value &&
    draft.value.tiers.length < MAX_TIERS &&
    draft.value.tiers.every((t) => t.length > 0) &&
    unassigned.value.length > 0
)

function gatewayStatus(name: string) {
  return memberStatus(gatewaysStore.list.rows.find((g) => g.name === name))
}

// The draft is replaced, not changed in place, so the checks see the change.
function setTiers(tiers: string[][]) {
  if (draft.value) draft.value = { ...draft.value, tiers }
}
const addMember = (tier: number, name: string) =>
  setTiers(draft.value!.tiers.map((t, i) => (i === tier ? [...t, name] : t)))
const removeMember = (tier: number, name: string) =>
  setTiers(draft.value!.tiers.map((t, i) => (i === tier ? t.filter((n) => n !== name) : t)))
const addTier = () => setTiers([...draft.value!.tiers, []])
const removeTier = (tier: number) => setTiers(draft.value!.tiers.filter((_, i) => i !== tier))

/** The group as loaded or last saved, as messages name it. */
const name = computed(() => editor.detail?.form.name ?? '')

function remove(id: string) {
  void record.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <RecordForm
    :form="form"
    :title="id ? t('routing.gateway_groups.edit') : t('routing.gateway_groups.new')"
  >
    <template v-if="draft && editor.detail">
      <v-alert
        v-if="editor.detail.notices.length"
        color="warning"
        role="note"
        class="mb-3"
      >
        <p
          v-for="notice in editor.detail.notices"
          :key="JSON.stringify(notice)"
          class="mb-0"
        >
          {{ render(notice) }}
        </p>
      </v-alert>

      <FormCard>
        <!-- The help follows the model's Mask, which also allows "-" and 32 characters;
             upstream's ValidationMessage says "a-zA-Z0-9_" and "less than 32". -->
        <TextField
          id="group-name"
          v-model.trim="draft.name"
          :label="text.label('name')"
          :readonly="!!id"
          :required="required('name')"
          :placeholder="required('name') ? t('app.form.required_placeholder') : undefined"
          :help="id ? text.hint('name') : text.help('name')"
          name="name"
        />
        <TextField
          id="group-description"
          v-model="draft.descr"
          :label="text.label('descr')"
          :help="text.help('descr')"
          name="descr"
        />
        <SelectField
          id="group-trigger"
          v-model="draft.trigger"
          :label="text.label('trigger')"
          :help="text.help('trigger')"
          :options="editor.detail.options.trigger"
          :required="required('trigger')"
          name="trigger"
        />
        <SelectField
          id="group-poolopts"
          v-model="draft.poolopts"
          :label="text.label('poolopts')"
          :help="text.help('poolopts')"
          :options="editor.detail.options.poolopts"
          name="poolopts"
        />
      </FormCard>

      <FormCard :title="text.section('tiers')">
        <p class="text-medium-emphasis text-body-small mb-2">
          {{ $t('routing.gateway_groups.tiers.first_used') }}
        </p>
        <p
          v-if="errors.tiers"
          id="group-tiers-error"
          class="text-error text-body-small"
        >
          {{ errors.tiers }}
        </p>
        <template
          v-for="(members, i) in draft.tiers"
          :key="i"
        >
          <hr
            v-if="i > 0"
            class="my-3"
          />
          <div
            role="group"
            :aria-labelledby="`group-tier-${i + 1}`"
            :aria-describedby="errors.tiers ? 'group-tiers-error' : undefined"
          >
            <div class="d-flex align-baseline justify-space-between ga-2 mb-1">
              <h3
                :id="`group-tier-${i + 1}`"
                class="text-body-small font-weight-semibold text-medium-emphasis mb-0"
              >
                {{ $t('routing.gateway_groups.tiers.tier', { number: i + 1 }) }}
              </h3>
              <v-btn
                v-if="draft.tiers.length > 1"
                variant="text"
                size="small"
                class="text-error pa-0"
                :aria-label="$t('routing.gateway_groups.tiers.remove_tier', { number: i + 1 })"
                @click="removeTier(i)"
              >
                {{ $t('common.remove') }}
              </v-btn>
            </div>
            <ul
              v-if="members.length"
              class="list-none mb-2"
            >
              <li
                v-for="name in members"
                :key="name"
                class="d-flex align-center justify-space-between ga-2"
              >
                <span><StatusDot :status="gatewayStatus(name)" />{{ name }}</span>
                <v-btn
                  variant="text"
                  size="small"
                  class="text-medium-emphasis"
                  :aria-label="
                    $t('routing.gateway_groups.tiers.remove_member', { name, number: i + 1 })
                  "
                  @click="removeMember(i, name)"
                >
                  <v-icon
                    :icon="mdiClose"
                    aria-hidden="true"
                  />
                </v-btn>
              </li>
            </ul>
            <div>
              <v-menu>
                <template #activator="{ props: activator }">
                  <v-btn
                    v-bind="activator"
                    :id="`group-add-${i + 1}`"
                    size="small"
                    variant="outlined"
                    :disabled="unassigned.length === 0"
                    append-icon="$dropdown"
                  >
                    {{ $t('routing.gateway_groups.tiers.add_gateway') }}
                  </v-btn>
                </template>
                <v-list role="menu">
                  <v-list-item
                    role="menuitem"
                    v-for="option in unassigned"
                    :key="option.value"
                    @click="addMember(i, option.value)"
                  >
                    <!-- The name alone: the firewall's label adds the address, which can be long. -->
                    <StatusDot :status="gatewayStatus(option.value)" />{{ option.value }}
                  </v-list-item>
                </v-list>
              </v-menu>
            </div>
          </div>
        </template>
        <hr class="my-3" />
        <v-btn
          color="primary"
          variant="outlined"
          size="small"
          class="align-self-start"
          :disabled="!canAddTier"
          @click="addTier"
        >
          <v-icon
            :icon="mdiPlus"
            class="me-2"
            aria-hidden="true"
          />
          {{ $t('routing.gateway_groups.tiers.add_tier') }}
        </v-btn>
      </FormCard>

      <RecordRemoval
        v-if="id"
        :id="form.id('danger')"
        :action="removal"
        :title="t('routing.gateway_groups.remove.title', { name })"
        :message="t('routing.gateway_groups.remove.message', { name })"
        :label="t('routing.gateway_groups.remove.label')"
        @confirm="remove(id)"
      />
    </template>
  </RecordForm>
</template>
