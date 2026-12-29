# @10sense/e2e

Browser fault-injection tests of how the frontend shows API failures and recovers from them. Every page the app links to, and its drawers for a new record, under five faults.

The app runs in Chromium from a build. Its API requests are answered from recordings, so no request reaches a firewall, and one request per case is made to fail. Generic rules (`src/oracles.ts`) then judge what the page shows, and whether it is back to normal once the fault has gone.

## Run

1. `pnpm inventory` finds the app's pages by following its links on the dev firewall, and writes them to `src/routes.json` (committed). Run it again when pages were added, and look at the diff: the crawl has missed 39 drawers for a new record that the lists link to, which were added by hand. Links to single records go to `.recordings/records.json`: `pnpm record` takes up to three edit drawers of each type from there.
2. `pnpm build:app` builds the frontend into `.app/`. The cases load it from disk, without a server. Build again after a change to the frontend.
3. `pnpm record` reads each route once from the dev firewall and saves its answers, redacted, to `.recordings/`. `E2E_RECORD_MISSING=1` records only the routes that have none yet. Of an event stream, which has no end, it keeps the first three seconds. The answers hold the firewall's configuration: the directory is gitignored and stays local.
4. `pnpm fuzz` runs the matrix (about 45 minutes for all of it). `pnpm fuzz -g "traffic"` runs the cases whose name matches.
5. `pnpm fuzz:writes` runs the failed saves and applies (about 15 minutes), see "Saves".
6. `pnpm fuzz:courses` runs what happens over time, such as a reboot (under a minute), see "Courses".
7. `pnpm summary` prints the last run's violations by rule; each run keeps its own file in `report/runs/`, which it also takes as an argument. A case that fails leaves a screenshot and the page's ARIA snapshot in `report/cases/<case>/`.

`inventory` and `record` talk to the dev firewall through the dev server: `pnpm exec vite --host localhost --port 5174` in `apps/frontend` (`E2E_BASE_URL` names another address). Both are read-only: `src/firewall.ts` sends GETs and the POSTs known to read, refuses the rest, and the run fails if anything was refused.

Out of scope: the firewall's Migration assistant (`src/routes.ts`).

Options, as environment variables:

- `E2E_BASE_URL`: run the cases against a dev server instead of the build. Slower, but Vue's warnings count as errors there.
- `E2E_TRACE=1`: keep a Playwright trace of each failed case in `test-results/`. Off by default: tracing slows every case.
- `E2E_WORKERS`: how many cases run at once. By default the number of cores less four.

## The matrix

Route x when x fault x request. Names read `route | when | fault | request`.

- **When:** `first` is the route's first load in the page, `reload` a visit with what an earlier one loaded still in the stores.
- **Fault:** `http500`, `denied` (403), `payload` (a 200 no schema accepts), `noAnswer` (the request alone gets no answer), `outage` (nothing does). `control` is no fault: it checks the replay itself.
- **Request:** each distinct request the route makes that the app shell does not make too.

## Saves

A form x how its save goes: a drawer for each type of record the inventory found, and each page with settings. A case edits a field, presses Save and judges the form; then the fault goes, and the same Save has to work. Writes are answered by the replay itself (`accepted` in `src/api.ts`): none is ever recorded or sent to a firewall.

- **`save` cases:** the faults of the matrix on every write, `refused` (a 500 with the firewall's message), `rejected` (not saved, without a reason) and `invalid` (a message on the edited field). `control` works, `double` presses Save twice at once. The write is sent once, the failure is told once and with its cause, the edits are kept, nothing is left to apply, and Save works afterwards.
- **`apply` cases**, for settings that are applied as they are saved: the save works and applying fails. The "not active yet" notice says so with the cause, without a toast, the change stays pending, and "Apply again" applies without saving. Skipped where a save does not apply.

For a record, the edit drawer of the first of its type that can be saved is taken. A type without one on the dev firewall has its create drawer filled in instead, with the values in `src/forms.ts`: a new type needs an entry there, which a test asks for. The replay's live check keeps the messages of the empty form on the fields that were not filled in, so it can hold Save, but it takes any value: whether the firewall would is not tested.

Pages whose submit button saves nothing are in `NOT_SAVED`, such drawers in `NO_RECORD` (`src/routes.ts`).

**`pending` cases** (`src/pending.spec.ts`), for the button by a page's title that applies what was saved before. What is pending is put in the browser's storage, as after a reload. `control` presses it on every tab of every page that has it, `double` twice at once. The faults of an apply run once for each source: the button's menu opens with the cause, the changes stay pending, and pressing again works. `several` has all of a page's sources pending and applies one. A new source needs an entry in `src/sources.ts`, which a test asks for.

**`toggle` cases** (`src/toggles.spec.ts`): the on/off box and the logging button of a row, Enable and Disable for chosen rows and for all, and the switches of IPsec and WireGuard. A failure is told once with its cause, the control goes on showing what the firewall has, and nothing more waits to be applied. Whether a toggle that works shows the new state is not judged: the list that is loaded again is the recorded one. Lists without a record on the dev firewall are not covered: the shaper's three, DHCP relays, Destination NAT, one-to-one NAT and NPT, and the IDS policies, adjustments and rules.

**`remove` cases** (`src/removals.spec.ts`): the removal in the drawer of every type of record that is recorded, of chosen rows, and of an entry of a table (alias tables, routing table, states). Besides the faults above there is `inUse`: the firewall lists what still refers to the record. The record stays where it was, the failure is told once with its cause, nothing more waits to be applied, and it can be tried again.

**`start`, `stop` and `restart` cases** (`src/services.spec.ts`): each service on one page that has its buttons, and the list of all services. The answer to a command says nothing of the service, so the app reads the status next. The replay therefore keeps a state of its own (`service` in `src/firewallModel.ts`), which a command changes; with `dead` the command is accepted and the service does not follow.

## Courses

What the firewall goes through, and what the app makes of it. `src/firewallModel.ts` says what state the firewall is in: up, down, or booting. The app's clock is the test's (`page.clock`), so minutes of a reboot take seconds; only the browser's own request timeouts stay real. The course of a reboot is taken from upstream's code, not measured on a firewall.

**Reboots** (`src/reboot.spec.ts`), by what asks for one: Restart and Shut down on the Power page, a restored configuration (a made-up file that goes no further than the replay), and an update that ends in a reboot. The firewall restarts as usual, is never seen down, takes long, goes down again while it boots, or never comes back; the user may not read the system status, or it is unreadable.

- While it lasts the page says so, and no outage covers that. Elsewhere the overlay says that the firewall restarts.
- Once the firewall is back nothing locks the app, nothing says any more that it restarts, the user is where they belong, and it was asked for once. A later outage is told as one.
- The user presses Back, goes to another page where the page lets them, or reloads the browser meanwhile.
- The request itself fails as in "Saves", or its answer is lost and the firewall restarts all the same.
- An update's job (`job` in `src/firewallModel.ts`) is told by its log, as upstream's scripts write it. It may also end without the reboot it announced, or the firewall stays away until the app gives up.

**Firmware jobs** (`src/firmware.spec.ts`): each of the 14 actions that start one runs once, from its own button to its end. What can become of a job is played with one audit, as all share a store: it never starts, another client's job is in the way or gets in first, the web GUI restarts or the firewall is away meanwhile, the log cannot be read, is lost or is another job's, the job dies or is silent for long, the page is left or loaded again, and the request for it fails, with the job started or not. The page says how the job stands, shows its output and what went wrong, asks for a job once, and lets nobody start another one meanwhile; afterwards another one works. The firewall answers "ok" whether a job starts or not, so `starts` in `src/firewallModel.ts` says what becomes of it.

**Outages** (`src/outage.spec.ts`): one page of each kind loads during an outage of each cause (no answer, this device offline, 502, 503, 504), while the firewall goes away three times, and while a check is still on its way when it is back; and stands open when the firewall goes away. Three forms have unsaved edits, or are being saved. The overlay says why, nothing under it can be used, the firewall is checked now and then, each read that waited is answered once, nothing is written or sent twice, and the page, its edits and the focus are as before. What a page refreshes by itself is not counted (`REFRESHED`).

**Timing** (`src/timing.spec.ts`): an answer that comes after that of a later search, page or record changes nothing. A page left while it loads tells nothing of it on the next one, and loads as always on return. A drawer that saves is not left, a settings tab may be; either way the outcome is told once. A poll that fails says so without flicker, goes on, and is as before once it works. Timeouts are real, but ten times as short (`hurry`): a load, a save, an apply, the health check, and everything at once. `meet` in `src/api.ts` holds a request, or answers it otherwise.

## Files

- `src/inventory.ts`, `src/routes.json`, `src/routes.ts`: the crawl, the routes it found, and which of them are under test.
- `src/firewall.ts`: the read-only guard for runs against the dev firewall.
- `src/app.ts`: the built app, served from disk.
- `src/record.ts`, `src/recording.ts`: the recorder and its files.
- `src/api.ts`: the replay and the faults.
- `src/firewallModel.ts`: the state of the firewall that the replay plays.
- `src/page.ts`: what the page shows, when it has settled, navigation inside the app.
- `src/oracles.ts`: the rules.
- `src/known.ts`: the violations the design accepts, each with its reason. They are reported and fail no case.
- `src/session.ts`: a page of the app in replay, and a case's evidence.
- `src/form.ts`: fills in, edits and reads a form.
- `src/forms.ts`: what a new record of each type is filled in with.
- `src/sources.ts`: the pages with a pending changes button, and what they apply.
- `src/courses.ts`: moves the app's clock, and collects what a course finds.
- `src/baseline.ts`: a route's page without a fault, to compare with.
- `src/edited.ts`: opens a form and edits it.
- `src/cases.ts`: what the cases of failed writes share.
- `src/matrix.spec.ts`, `src/writes.spec.ts`, `src/pending.spec.ts`, `src/toggles.spec.ts`, `src/removals.spec.ts`, `src/services.spec.ts`, `src/reboot.spec.ts`, `src/firmware.spec.ts`, `src/outage.spec.ts`, `src/timing.spec.ts`: the cases of failed loads, of failed saves, of pending changes, of toggles, of removals, of service commands, of reboots, of firmware jobs, of outages, and of timing.
