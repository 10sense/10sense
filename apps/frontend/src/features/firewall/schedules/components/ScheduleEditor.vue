<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiChevronRight } from '@mdi/js'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import DetailItem from '@/features/app/components/facts/DetailItem.vue'
import DetailList from '@/features/app/components/facts/DetailList.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import SampleNotice from '@/features/app/components/SampleNotice.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { createPath, editPath, firewallPaths, scheduleRangesPath } from '../../paths'
import { scheduleModel } from '../models'
import { useSchedulesStore } from '../stores/schedules'

/**
 * Drawer of a schedule (dialogSchedule.xml); adds one without `id`. Its time
 * ranges are records of their own, which open in this drawer's place.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { list, editor, removal } = useSchedulesStore()

const form = useRecordForm({
  schema: scheduleModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.schedules,
  idPrefix: 'firewall-schedule',
  textBase: 'firewall.schedules',
  removal,
})

const ranges = computed(() => list.rows.find(({ id }) => id === props.id)?.ranges ?? [])
</script>

<template>
  <FormDrawer
    v-bind="form.drawer"
    :save="{ blocked: true }"
    :save-hint="t('app.sample.save_hint')"
  >
    <SampleNotice />
    <SectionCard>
      <!-- Rules name the schedule: the firewall refuses to change it. -->
      <DetailList
        v-if="id"
        class="mb-4"
      >
        <DetailItem :label="form.text('name').label">{{ form.saved?.name }}</DetailItem>
      </DetailList>
      <TextField
        v-else
        v-bind="form.text('name')"
      />
      <TextField v-bind="form.text('descr')" />
    </SectionCard>

    <SectionCard :title="t('firewall.schedule_ranges.title')">
      <p
        v-if="!id"
        class="text-medium-emphasis my-0"
      >
        {{ t('firewall.schedules.save_first') }}
      </p>
      <template v-else>
        <p
          v-if="ranges.length === 0"
          class="text-medium-emphasis mt-0 mb-3"
        >
          {{ t('firewall.schedules.no_ranges') }}
        </p>
        <v-list
          v-else
          bg-color="transparent"
          class="pt-0 mb-3"
          :aria-label="t('firewall.schedule_ranges.title')"
        >
          <v-list-item
            v-for="range in ranges"
            :key="range.id"
            :to="editPath(scheduleRangesPath(id), range.id)"
            :append-icon="mdiChevronRight"
            :title="`${range.days}, ${range.time}`"
            :subtitle="range.description || undefined"
          />
        </v-list>
        <AddButton :to="createPath(scheduleRangesPath(id))">
          {{ t('firewall.schedule_ranges.add') }}
        </AddButton>
      </template>
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
      :message="t('firewall.schedules.remove.message', { count: ranges.length })"
      disabled
    >
      {{ t('app.sample.remove_hint') }}
    </RecordRemoval>
  </FormDrawer>
</template>
