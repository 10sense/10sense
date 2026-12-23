// What `/firewall/schedule/*` of OPNsense 27.1 answers, as invented schedules:
// this release has no such API. The page and its drawers say that they show
// samples.

interface SampleRange {
  uuid: string
  /** Weekdays from 1, Monday; or none. */
  position: string
  /** MM/DD in every year; or none. */
  dates: string
  start: string
  stop: string
  descr: string
}

interface SampleSchedule {
  uuid: string
  active: '0' | '1'
  name: string
  descr: string
  ranges: SampleRange[]
}

const schedules: SampleSchedule[] = [
  {
    uuid: '6f0c8a52-3d1e-4b7a-9c55-0d2f4a7e1b01',
    active: '1',
    name: 'office_hours',
    descr: 'Office hours',
    ranges: [
      {
        uuid: 'a1d3c7f0-52b8-4e64-8f19-7c0b9e2d4a11',
        position: '1,2,3,4,5',
        dates: '',
        start: '08:00',
        stop: '18:00',
        descr: 'Weekdays',
      },
    ],
  },
  {
    uuid: '6f0c8a52-3d1e-4b7a-9c55-0d2f4a7e1b02',
    active: '0',
    name: 'maintenance',
    descr: 'Maintenance windows',
    ranges: [
      {
        uuid: 'a1d3c7f0-52b8-4e64-8f19-7c0b9e2d4a21',
        position: '7',
        dates: '',
        start: '02:00',
        stop: '04:00',
        descr: 'Backups',
      },
      {
        uuid: 'a1d3c7f0-52b8-4e64-8f19-7c0b9e2d4a22',
        position: '3',
        dates: '',
        start: '22:00',
        stop: '23:00',
        descr: 'Updates',
      },
    ],
  },
  {
    uuid: '6f0c8a52-3d1e-4b7a-9c55-0d2f4a7e1b03',
    active: '0',
    name: 'holidays',
    descr: 'Office closed',
    ranges: [
      {
        uuid: 'a1d3c7f0-52b8-4e64-8f19-7c0b9e2d4a31',
        position: '',
        dates: '01/01,12/25,12/26',
        start: '00:00',
        stop: '23:59',
        descr: '',
      },
    ],
  },
  {
    uuid: '6f0c8a52-3d1e-4b7a-9c55-0d2f4a7e1b04',
    active: '1',
    name: 'new_site',
    descr: '',
    ranges: [],
  },
]

const weekdays: Record<string, string> = {
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
  7: 'Sunday',
}

/** Every hour at these minutes, as the firewall offers them. */
const times = Array.from({ length: 24 }, (_, hour) =>
  ['00', '15', '30', '45', '59'].map((minute) => `${String(hour).padStart(2, '0')}:${minute}`)
).flat()

const timeOptions = (chosen: string) =>
  Object.fromEntries(
    times.map((time) => [time, { value: time, selected: time === chosen ? 1 : 0 }])
  )

/** The fields as the firewall stores them: `month` and `day` in step, for each date. */
function stored({ dates, start, stop }: SampleRange) {
  const pairs = dates.split(',').filter(Boolean)
  const part = (index: number) => pairs.map((date) => Number(date.split('/')[index])).join(',')
  return { month: part(0), day: part(1), hour: `${start}-${stop}` }
}

/** schedule/search_item: the time ranges flattened into the row's keys. */
export function sampleSearch() {
  const rows = schedules.map(({ uuid, active, name, descr, ranges }) => ({
    uuid,
    active,
    name,
    descr,
    ...(ranges.length === 0 && { timerange: '' }),
    ...Object.fromEntries(
      ranges.flatMap((range) => {
        const at = (field: string) => `timerange.${range.uuid}.${field}`
        const { month, day, hour } = stored(range)
        const names = range.position.split(',').flatMap((day) => weekdays[day] ?? [])
        return [
          [at('position'), range.position],
          [`%${at('position')}`, names.join(',')],
          [at('month'), month],
          [at('day'), day],
          [at('hour'), hour],
          [at('dates'), range.dates],
          [at('start_time'), range.start],
          [at('stop_time'), range.stop],
          [at('rangedescr'), range.descr],
        ]
      })
    ),
  }))
  return { rows, rowCount: rows.length, total: rows.length, current: 1 }
}

/** The range as `get_item` and `get_range` give it. */
const rangeNode = (range: SampleRange) => ({
  position: Object.fromEntries(
    Object.entries(weekdays).map(([day, value]) => [
      day,
      { value, selected: range.position.split(',').includes(day) ? 1 : 0 },
    ])
  ),
  ...stored(range),
  dates: range.dates,
  start_time: timeOptions(range.start),
  stop_time: timeOptions(range.stop),
  rangedescr: range.descr,
})

/** schedule/get_item, or a new schedule's defaults; `[]` for one that is gone. */
export function sampleItem(id?: string) {
  if (id === undefined) return { schedule: { active: '1', name: '', descr: '', timerange: [] } }
  const found = schedules.find(({ uuid }) => uuid === id)
  if (!found) return []
  const { active, name, descr, ranges } = found
  return {
    schedule: {
      active,
      name,
      descr,
      timerange: Object.fromEntries(ranges.map((range) => [range.uuid, rangeNode(range)])),
    },
  }
}

const newRange: SampleRange = {
  uuid: '',
  position: '',
  dates: '',
  start: '00:00',
  stop: '23:59',
  descr: '',
}

/** schedule/get_range, or a new range's defaults; `[]` for one that is gone. */
export function sampleRange(id?: string) {
  if (id === undefined) return { timerange: rangeNode(newRange) }
  for (const { uuid, name, ranges } of schedules) {
    const range = ranges.find((range) => range.uuid === id)
    if (range) {
      return { timerange: rangeNode(range), schedule: { [uuid]: { value: name, selected: 1 } } }
    }
  }
  return []
}
