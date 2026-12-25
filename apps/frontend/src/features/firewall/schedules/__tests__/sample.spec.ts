import { describe, expect, it } from 'vitest'
import { scheduleRangeRows, ScheduleSearchSchema } from '@shared/zod/firewall/schedule.dto'
import { nodeOf, readModel, writeModel } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { rangeModel, scheduleModel } from '../models'
import { sampleItem, sampleRange, sampleSearch } from '../sample'

// The samples stand in for OPNsense 27.1's answers: what reads them is what
// will read the firewall's.

describe('schedule/search_item', () => {
  const { rows } = ScheduleSearchSchema.parse(sampleSearch())

  it('gives the time ranges of each schedule, from the keys of its row', () => {
    const ranges = rows.map((row) => [
      row.name,
      scheduleRangeRows(row).map((r) => r.position || r.dates),
    ])
    expect(ranges).toEqual([
      ['office_hours', ['1,2,3,4,5']],
      ['maintenance', ['7', '3']],
      ['holidays', ['01/01,12/25,12/26']],
      ['new_site', []],
    ])
  })

  it('has a record for each', () => {
    for (const row of rows) {
      const { values } = readModel(
        nodeOf(sampleItem(row.uuid), 'schedule'),
        schemaFields(scheduleModel)
      )
      expect(values).toEqual({ name: row.name, descr: row.descr })
      for (const range of scheduleRangeRows(row)) {
        const node = nodeOf(sampleRange(range.uuid), 'timerange')
        const written = writeModel(
          readModel(node, schemaFields(rangeModel)).values,
          schemaFields(rangeModel)
        )
        const { position, dates, start_time, stop_time, rangedescr } = range
        expect(written).toEqual({ position, dates, start_time, stop_time, rangedescr })
      }
    }
  })
})

it('has no record that the list has not', () => {
  expect(() => nodeOf(sampleItem('gone'), 'schedule')).toThrow()
  expect(() => nodeOf(sampleRange('gone'), 'timerange')).toThrow()
})
