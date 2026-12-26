# @10sense/e2e

Browser fault-injection tests of how the frontend shows API failures and recovers from them. A spike: five routes, five faults.

The app runs in Chromium against the dev server. Its API requests are answered from recordings, so no request reaches a firewall, and one request per case is made to fail. Generic rules (`src/oracles.ts`) then judge what the page shows, and whether it is back to normal once the fault has gone.

## Run

1. `pnpm build:app` builds the frontend into `.app/`. The cases load it from disk, without a server. Build again after a change to the frontend.
2. `pnpm record` reads each route once from the dev firewall and saves its answers, redacted, to `.recordings/`. It needs the dev server: `pnpm exec vite --host localhost --port 5174` in `apps/frontend` (`E2E_BASE_URL` names another address). The answers hold the firewall's configuration: the directory is gitignored and stays local.
3. `pnpm fuzz` runs the matrix. `pnpm fuzz -g "traffic"` runs the cases whose name matches.
4. `pnpm summary` prints the last run's violations by rule.

Options, as environment variables:

- `E2E_BASE_URL`: run the cases against a dev server instead of the build. Slower, but Vue's warnings count as errors there.
- `E2E_TRACE=1`: keep a Playwright trace of each failed case in `test-results/`. Off by default: tracing slows every case.
- `E2E_WORKERS`: how many cases run at once. By default the number of cores less four.

## The matrix

Route x when x fault x request. Names read `route | when | fault | request`.

- **When:** `first` is the route's first load in the page, `reload` a visit with what an earlier one loaded still in the stores.
- **Fault:** `http500`, `denied` (403), `payload` (a 200 no schema accepts), `noAnswer` (the request alone gets no answer), `outage` (nothing does). `control` is no fault: it checks the replay itself.
- **Request:** each distinct request the route makes that the app shell does not make too.

## Files

- `src/routes.ts`: the routes under test.
- `src/app.ts`: the built app, served from disk.
- `src/record.ts`, `src/recording.ts`: the recorder and its files.
- `src/api.ts`: the replay and the faults.
- `src/page.ts`: what the page shows, when it has settled, navigation inside the app.
- `src/oracles.ts`: the rules.
- `src/known.ts`: the violations the design accepts, each with its reason. They are reported and fail no case.
- `src/matrix.spec.ts`: the cases.
