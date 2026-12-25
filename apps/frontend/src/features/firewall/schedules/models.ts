import { defineModel, list, option, options, text } from '@/lib/model/schema'

// Firewall schedules of OPNsense 27.1 (Schedule.xml).

/** A schedule (dialogSchedule.xml). Rules name it, so the firewall refuses a new name. */
export const scheduleModel = defineModel({
  name: text(),
  descr: text(),
})

/**
 * A time range of a schedule (dialogScheduleRange.xml): on weekdays
 * (`position`, from 1, Monday), or on `dates` in every year, as MM/DD. The
 * firewall derives the fields it stores (`month`, `day`, `hour`) from these.
 */
export const rangeModel = defineModel({
  position: options(),
  dates: list(),
  start_time: option(),
  stop_time: option(),
  rangedescr: text(),
})
