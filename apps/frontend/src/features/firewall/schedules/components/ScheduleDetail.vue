<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiChevronRight } from '@mdi/js'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import DetailItem from '@/features/app/components/facts/DetailItem.vue'
import DetailList from '@/features/app/components/facts/DetailList.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import SampleNotice from '@/features/app/components/SampleNotice.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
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

const form = useModelForm({
  schema: scheduleModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.schedules,
  idPrefix: 'firewall-schedule',
  textBase: 'firewall.schedules',
})

const ranges = computed(() => list.rows.find(({ id }) => id === props.id)?.ranges ?? [])

function remove(id: string) {
  void form.closeAfter(() => removal.run(id))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('firewall.schedules.title_one') : t('firewall.schedules.new')"
    save-disabled
    :save-hint="t('app.sample.save_hint')"
  >
    <SampleNotice />
    <FormCard>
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
    </FormCard>

    <FormCard :title="t('firewall.schedule_ranges.title')">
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
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('firewall.schedules.remove.title')"
      :message="t('firewall.schedules.remove.message', { count: ranges.length })"
      :label="t('firewall.schedules.remove.label')"
      disabled
      @confirm="remove(id)"
    >
      {{ t('app.sample.remove_hint') }}
    </RecordRemoval>
  </EditorDrawer>
</template>
