/**
 * What upstream's GPS page fills in when a GPS type is chosen (set_gps_default()
 * in services_ntpd_gps.php): its sentences, baud rate, fudge times and
 * initialization commands, with the flags at their defaults. "Custom" has none:
 * choosing it leaves the form as it is.
 */
export interface GpsPreset {
  /** NMEA sentence bits; none means all. */
  nmea: string[]
  /** Baud rate key: "0" is 4800, "16" 9600. */
  speed: string
  fudge1: string
  fudge2: string
  initcmd: string
}

export const gpsPresets: Record<string, GpsPreset> = {
  Default: {
    nmea: [],
    speed: '0',
    fudge1: '0.155',
    fudge2: '',
    initcmd:
      '$PUBX,40,GSV,0,0,0,0*59\n$PUBX,40,GLL,0,0,0,0*5C\n$PUBX,40,ZDA,0,0,0,0*44\n$PUBX,40,VTG,0,0,0,0*5E\n$PUBX,40,GSV,0,0,0,0*59\n$PUBX,40,GSA,0,0,0,0*4E\n$PUBX,40,GGA,0,0,0,0\n$PUBX,40,TXT,0,0,0,0\n$PUBX,40,RMC,0,0,0,0*46\n$PUBX,41,1,0007,0003,4800,0\n$PUBX,40,ZDA,1,1,1,1\n',
  },
  Garmin: {
    nmea: [],
    speed: '0',
    fudge1: '',
    fudge2: '0.600',
    initcmd:
      '$PGRMC,,,,,,,,,,3,,2,8*5E\n$PGRMC1,,1,,,,,,W,,,,,,,*30\n$PGRMO,,3*74\n$PGRMO,GPRMC,1*3D\n$PGRMO,GPGGA,1*20\n$PGRMO,GPGLL,1*26\n',
  },
  Generic: {
    nmea: [],
    speed: '0',
    fudge1: '',
    fudge2: '0.400',
    initcmd: '',
  },
  MediaTek: {
    nmea: [],
    speed: '0',
    fudge1: '',
    fudge2: '0.400',
    initcmd:
      '$PMTK225,0*2B\n$PMTK314,1,1,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0*28\n$PMTK301,2*2E\n$PMTK320,0*2F\n$PMTK330,0*2E\n$PMTK386,0*23\n$PMTK397,0*23\n$PMTK251,4800*14\n',
  },
  SiRF: {
    nmea: [],
    speed: '0',
    fudge1: '',
    fudge2: '0.704',
    initcmd:
      '$PSRF103,00,00,01,01*25\n$PSRF103,01,00,01,01*24\n$PSRF103,02,00,00,01*24\n$PSRF103,03,00,00,01*24\n$PSRF103,04,00,01,01*24\n$PSRF103,05,00,00,01*24\n$PSRF100,1,4800,8,1,0*0E\n',
  },
  'U-Blox': {
    nmea: [],
    speed: '0',
    fudge1: '',
    fudge2: '0.400',
    initcmd:
      '$PUBX,40,GGA,1,1,1,1,0,0*5A\n$PUBX,40,GLL,1,1,1,1,0,0*5C\n$PUBX,40,GSA,0,0,0,0,0,0*4E\n$PUBX,40,GSV,0,0,0,0,0,0*59\n$PUBX,40,RMC,1,1,1,1,0,0*47\n$PUBX,40,VTG,0,0,0,0,0,0*5E\n$PUBX,40,GRS,0,0,0,0,0,0*5D\n$PUBX,40,GST,0,0,0,0,0,0*5B\n$PUBX,40,ZDA,1,1,1,1,0,0*44\n$PUBX,40,GBS,0,0,0,0,0,0*4D\n$PUBX,40,DTM,0,0,0,0,0,0*46\n$PUBX,40,GPQ,0,0,0,0,0,0*5D\n$PUBX,40,TXT,0,0,0,0,0,0*43\n$PUBX,40,THS,0,0,0,0,0,0*54\n$PUBX,41,1,0007,0003,4800,0*13\n',
  },
  SureGPS: {
    nmea: ['1'],
    speed: '16',
    fudge1: '',
    fudge2: '0.407',
    initcmd:
      '$PMTK225,0*2B\n$PMTK314,1,1,0,1,0,5,0,0,0,0,0,0,0,0,0,0,0,1,0*2D\n$PMTK301,2*2E\n$PMTK397,0*23\n$PMTK102*31\n$PMTK313,1*2E\n$PMTK513,1*28\n$PMTK319,0*25\n$PMTK527,0.00*00\n$PMTK251,9600*17\n',
  },
}

/** The flags every preset sets, as upstream does. */
export const gpsPresetFlags = {
  prefer: true,
  noselect: false,
  flag1: true,
  flag2: false,
  flag3: true,
  flag4: false,
  subsec: false,
} as const

/**
 * The checksum of an NMEA sentence: the XOR of the characters between "$" and
 * "*", as two upper-case hex digits (upstream's checksum calculator).
 */
export function nmeaChecksum(sentence: string): string {
  let sum = 0
  for (const char of sentence) sum ^= char.charCodeAt(0)
  return sum.toString(16).toUpperCase().padStart(2, '0')
}
