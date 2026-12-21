import { defineConfig } from 'prisma/config'
import { databaseUrl } from './src/databaseUrl'

// The CLI has no config option for this; it reads the variable after loading this file.
process.env.PRISMA_HIDE_UPDATE_MESSAGE = '1'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: databaseUrl() },
})
