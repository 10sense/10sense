import { describe, expect, it } from 'vitest'
import { gpsPresets, nmeaChecksum } from '../gps'

describe('nmeaChecksum', () => {
  it('XORs the characters between "$" and "*", as upstream', () => {
    // The U-Blox and MediaTek presets' sentences carry their checksums.
    expect(nmeaChecksum('PUBX,40,GGA,1,1,1,1,0,0')).toBe('5A')
    expect(nmeaChecksum('PMTK251,4800')).toBe('14')
  })

  it('pads a single digit', () => {
    expect(nmeaChecksum('AB')).toBe('03')
  })
})

describe('gpsPresets', () => {
  it("carries upstream's presets, decoded", () => {
    expect(Object.keys(gpsPresets)).toEqual([
      'Default',
      'Garmin',
      'Generic',
      'MediaTek',
      'SiRF',
      'U-Blox',
      'SureGPS',
    ])
    expect(gpsPresets['U-Blox']!.initcmd.split('\n')[0]).toBe('$PUBX,40,GGA,1,1,1,1,0,0*5A')
    expect(gpsPresets.SureGPS).toMatchObject({ nmea: ['1'], speed: '16', fudge2: '0.407' })
  })
})
