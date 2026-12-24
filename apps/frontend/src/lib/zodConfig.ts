import { z } from 'zod'

// Zod compiles object parsers with new Function(), after a probe for whether it may. The
// plugin's Content-Security-Policy refuses that, and browsers report the probe as a violation.
// Zod probes when the first object schema is created, so main.ts imports this file first, and
// vite.chunks.ts puts it in zod's own chunk to keep that order in a build.
z.config({ jitless: true })
