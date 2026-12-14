import { buildApp } from './app'
import { databaseUrl } from './databaseUrl'
import { openDb } from './db'

const port = 3001
const app = buildApp({ db: openDb(databaseUrl()), port, logStream: process.stdout })

// Loopback only: the app has no login of its own.
await app.listen({ host: '127.0.0.1', port })
