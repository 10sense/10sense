# @10sense/e2e

Browser fault-injection tests of how the frontend shows API failures and recovers from them. A spike: five routes, five faults.

The app runs in Chromium against the dev server. Its API requests are answered from recordings, so no request reaches a firewall, and one request per case is made to fail. Generic rules (`src/oracles.ts`) then judge what the page shows, and whether it is back to normal once the fault has gone.

## Run

1. Start the dev server in `apps/frontend`: `pnpm exec vite --host localhost --port 5174`. Set `E2E_BASE_URL` for another port.
2. `pnpm record` reads each route once from the dev firewall and saves its answers, redacted, to `.recordings/`. They hold the firewall's configuration: the directory is gitignored and stays local.
3. `pnpm fuzz` runs the matrix. `pnpm fuzz -g "traffic"` runs the cases whose name matches.
4. `node src/summary.ts` prints the last run's violations by rule.

A failed case keeps a Playwright trace in `test-results/`.

## The matrix

Route x when x fault x request. Names read `route | when | fault | request`.

- **When:** `first` is the route's first load in the page, `reload` a visit with what an earlier one loaded still in the stores.
- **Fault:** `http500`, `denied` (403), `payload` (a 200 no schema accepts), `noAnswer` (the request alone gets no answer), `outage` (nothing does). `control` is no fault: it checks the replay itself.
- **Request:** each distinct request the route makes that the app shell does not make too.

## Files

- `src/routes.ts`: the routes under test.
- `src/record.ts`, `src/recording.ts`: the recorder and its files.
- `src/api.ts`: the replay and the faults.
- `src/page.ts`: what the page shows, when it has settled, navigation inside the app.
- `src/oracles.ts`: the rules.
- `src/matrix.spec.ts`: the cases.
