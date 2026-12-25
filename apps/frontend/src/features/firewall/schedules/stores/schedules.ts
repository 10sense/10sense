import { defineStore } from 'pinia'
import type { ModelRules } from '@shared/api/modelRules'
import { msg } from '@shared/i18n/message'
import {
  scheduleRangeRows,
  ScheduleSearchSchema,
  type ScheduleRangeRow,
} from '@shared/zod/firewall/schedule.dto'
import { schemaFields } from '@/lib/model/schema'
import { actionSlice, listSlice, modelEditorSlice } from '@/store/slices'
import { datesText, weekdaysText } from '../calendar'
import { rangeModel, scheduleModel } from '../models'
import { sampleItem, sampleRange, sampleSearch } from '../sample'

export interface TimeRange {
  id: string
  /** Its weekdays or its dates, as text. */
  days: string
  /** "08:00–18:00" */
  time: string
  description: string
}

/** `always`: without time ranges, rules with the schedule apply at any time. */
export type ScheduleStatus = 'active' | 'inactive' | 'always'

export interface Schedule {
  id: string
  name: string
  description: string
  status: ScheduleStatus
  ranges: TimeRange[]
}

function toRange(row: ScheduleRangeRow): TimeRange {
  const values = (list: string) => list.split(',').filter(Boolean)
  return {
    id: row.uuid,
    days: row.position
      ? weekdaysText(values(row.position).map(Number))
      : datesText(values(row.dates)),
    time: `${row.start_time}–${row.stop_time}`,
    description: row.rangedescr,
  }
}

// By hand from OPNsense 27.1's Schedule.xml and Schedule.php: the OpenAPI
// baseline that `@shared/api/generated/rules` comes from has no schedules yet.
const scheduleRules: ModelRules = {
  name: {
    type: 'TextField',
    required: true,
    // The names `lan` and `wan` are reserved.
    mask: { source: '^(?!(?:lan|wan)$)[a-z0-9_-]{1,32}$', flags: 'i' },
  },
}
/** The drawer leaves out the days or the dates, by which the range repeats on. */
const rangeRules: ModelRules = {
  position: { required: true },
  dates: { required: true },
  start_time: { required: true },
  stop_time: { required: true },
}

const unsaved = () => Promise.reject(new Error('The schedules are samples'))

/**
 * Firewall schedules and their time ranges, which are records of their own.
 * The API (ScheduleController) comes with OPNsense 27.1: until then these are
 * samples in its shape, and cannot be saved.
 */
export const useSchedulesStore = defineStore('firewall/schedules', () => {
  const list = listSlice<Schedule>({
    loadFailed: msg('firewall.schedules.errors.load'),
    async fetch() {
      const { rows } = ScheduleSearchSchema.parse(sampleSearch())
      return rows.map((row) => {
        const ranges = scheduleRangeRows(row).map(toRange)
        return {
          id: row.uuid,
          name: row.name,
          description: row.descr,
          status: ranges.length === 0 ? 'always' : row.active === '1' ? 'active' : 'inactive',
          ranges,
        }
      })
    },
  })

  const editor = modelEditorSlice({
    fields: schemaFields(scheduleModel),
    node: 'schedule',
    get: async (id) => sampleItem(id),
    set: unsaved,
    rules: scheduleRules,
    errors: {
      load: msg('firewall.schedules.errors.load_one'),
      save: msg('firewall.schedules.errors.save'),
      rejected: msg('firewall.schedules.errors.rejected'),
    },
    notify: {
      created: 'firewall.schedules.notify.created',
      saved: 'firewall.schedules.notify.saved',
    },
    describe: (form) => String(form.name ?? ''),
    onSaved: () => list.load(),
  })

  const rangeEditor = modelEditorSlice({
    fields: schemaFields(rangeModel),
    node: 'timerange',
    get: async (id) => sampleRange(id),
    set: unsaved,
    rules: rangeRules,
    errors: {
      load: msg('firewall.schedule_ranges.errors.load_one'),
      save: msg('firewall.schedule_ranges.errors.save'),
      rejected: msg('firewall.schedule_ranges.errors.rejected'),
    },
    notify: {
      created: 'firewall.schedule_ranges.notify.created',
      saved: 'firewall.schedule_ranges.notify.saved',
    },
    describe: (form) => String(form.rangedescr ?? ''),
    onSaved: () => list.load(),
  })

  /** Removes a schedule, and its time ranges with it. */
  const removal = actionSlice<[id: string]>({
    failed: msg('firewall.schedules.errors.remove'),
    run: unsaved,
  })
  const rangeRemoval = actionSlice<[id: string]>({
    failed: msg('firewall.schedule_ranges.errors.remove'),
    run: unsaved,
  })

  return { list, editor, removal, rangeEditor, rangeRemoval }
})
