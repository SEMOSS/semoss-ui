# AGENTS.md - @semoss/client

> **Inherits from:** [root AGENTS.md](../../AGENTS.md): non-negotiables, task skills, and [standards](../../docs/README.md#standards).

The main SEMOSS web application: catalogs, settings, access control, workbenches and admin tools.

## Boundaries

- **Must not:** be imported by any other package. It is an application, not a library.
- Reuse dependencies through their public entry points before adding local code.
- **SDK first.** Sign in, sign out, registration, LinOTP, file upload and download, engine
  members, logout and permission batches are `@semoss/sdk` APIs. Do not restore client wrappers.
- New feature code goes in `src/features/<feature>/`. Older route files use legacy names; do not
  turn an unrelated edit into a route-file rename.

## Invariants / Easy to Break

- **Admin mode means admin endpoints.** Outside admin mode an admin acts with their own
  permissions. Anything done to someone else's engine or project in admin mode must call the
  `Admin*` pixel or `/auth/admin/...` endpoint (SMSS read and save, access requests, deletes,
  permission batches). SDK calls take an `admin` flag.
- **Session and config belong to the SDK.** `main.tsx` calls `Session.initialize()` once;
  `Router` waits on its status. Read with `useSession`, `useConfig` and `useSessionInsight` from
  `@semoss/sdk/react`; the client keeps no copy. Workbenches seed permissions with
  `Session.permissions.sync`/`refresh`.
- **State.** There is no `stores/root` or `useRootStore`. New shared state uses `StoreState` +
  `useStoreSelector`. Legacy stores migrate one per change:
  - MobX: `stores/designer/`, `stores/workspace/`, and the `observer` reads over renderer block
    state in `components/blocks-workspace/` (these move with `@semoss/renderer`, not before).
  - Zustand: `stores/assistant/`, `stores/page/`, `stores/workbench/` (`model`, `database`,
    `automation`). The workbench domain stores take the dock's `StoreApi<WorkbenchState>` and
    move with or after `@semoss/workbench`.
- **Workbench layout cache.** A cached layout replaces the default. When you change a default
  layout, bump the version at the end of its cache key (`workbench-layout--<id>--<version>`),
  or people who opened it before never see the change.
- **Settings sections are ordered by hand.** Engine and project settings section lists are
  alphabetical with Dangerous last; nothing sorts them at runtime.
- **Catalog name key is reserved.** Engine import forms keep the catalog name under
  `CATALOG_NAME_KEY`; the backend drops it before writing the smss.
- **The SMSS Variables view never parses SMSS text.** An engine's SMSS read returns `entries`,
  its values in the order the SMSS holds them, and `updateEngineSmssValues` sends an ordered list
  of changes the backend applies to the text: a changed key keeps its place, a new key goes at the
  end, and every other line stays as it is. Secrets arrive without values and can only be replaced
  (`features/smss-variables/`). Projects have the text view only.
- **A dependency save sends only the manual rows.** `SetCatalogDependencies` replaces the manual
  links and keeps the automatic ones the backend records from configuration, so every save builds
  its payload from manual rows with `toCatalogDependencyPayload`. One target can be linked in two
  roles: key rows with `getDependencyKey`, never by id alone.
- **A dependency call names the item by its id alone.** The backend reads an engine's or a
  project's type from its id and sends it on the item's own node (`type`), so the pixel builders
  in `api/catalog-dependencies.ts` take no type and no read waits for one.
- **Private dependencies keep their id.** The backend sends a dependency the user has no access
  to, and that is neither public nor discoverable, as its id and type only (`is_private` from
  `GetCatalogDependencies`, `isPrivate` from `GetCatalogDependencyGraph`), so a save keeps it.
  Every place that names one says "Private Resource" (`getDependencyDisplayName`,
  `PRIVATE_DEPENDENCY_NAME`).
- **One read draws an item's Ontology tab.** `GetCatalogDependencyGraph` returns the nodes and
  edges around the item, what it uses and what uses it, each node with the signed-in user's own
  access. The tab builds its graph from that read alone, and a traversal reads the same reactor
  around another item. Its node and edge schemas extend the admin Ontology's (`graphItemSchema`,
  `graphLinkSchema` in `api/dependency-map.ts`).
- **The backend decides what a link means for someone.** It walks every path their calls take,
  delegated permissions given to the app or agent behind a chain of engines included, and a link
  is a gap when any path to it has nothing to cover it. `getUserCatalogAccess` sends each link a
  picked user's calls reach on the admin Ontology, by edge id, and `GetCatalogDependencyGraph`
  sends `access` on each edge of an item's Ontology tab; a tab link two reads send keeps the worse
  answer. `toLinkAccess` reads both. The client never works a link out from its two ends.
- **The open-app warning asks the backend.** `/auth/catalogDependency/getCatalogDependencyAccess`
  lists what the user is missing, all the way down, and what delegated access covers; the client
  never works that out from a graph. The layouts run it (`CatalogDependencyWarning`); pages add none.
- **A layout refresh keeps the page.** The context's one `refresh` (`useCatalogItem`) keeps the page
  mounted under the `LoadingScreen` overlay; only the first read shows a spinner.
- **Permission reads are REST calls.** What a user can use is a permission, so it is read from
  `/auth` endpoints (`getCatalogDependencyAccess` in `api/catalog-dependencies.ts`,
  `getUserCatalogAccess` in `api/dependency-map.ts`), never from a pixel. The dependency links
  and graphs are catalog data and stay pixels.
- **The backend lays out the admin Ontology's whole network; the client places explorations and
  subsets.** `AdminGetCatalogDependencyGraph` returns the whole network with every node's position,
  and `features/dependency-map/` adds no layout library. Explore is worked out on the client from
  that one read: `exploreNetwork` (`dependency-exploration.ts`) replays the steps over it, and
  every item shown remembers the item that revealed it. `getRadialLayout`
  (`dependency-radial-layout.ts`), a pure function, draws that as rings around the starting item:
  what it uses above, what uses it below, each item one ring further out than the item that
  revealed it and inside that item's slice of the ring, a long run of items wrapped into rows, and
  only a crowded ring moved out. With the subset toggle on (`subset=1`), `selectMapSubset` keeps
  only what the filters and the lens keep. A subset of the whole network is placed by
  `getForceLayout` (`dependency-force-layout.ts`), a pure function that mirrors
  `CatalogDependencyGraphLayout`: each linked group settles as a seeded spring-electrical network,
  scaled 320 across and 160 down per unit, its cards moved apart; the groups are shelf packed about
  16:9, and the items with no links go in a block below, a row per type. A subset of an exploration
  keeps the exploration's places. Both layouts give the same picture for the same input in any
  order. The address keeps the item an exploration starts from (`focus`) and its steps (`step`),
  not the items shown, so undo, start over and the trail's way back to a step are a shorter list of
  steps and a shared address draws the same canvas. The trail numbers the steps from 1, and every
  card carries the number of the step that revealed it (`revealedAt`), so a card and its step read
  together; a group or an ungroup takes a number but reveals no card. A step traverses one level (`up`, `down`,
  `both`, from one item or from every item shown), shows one item (`show`), or changes how what is
  shown is drawn (`group`, `ungroup`). A group draws the items of one type that one item revealed
  one way as one card, with their links drawn from the card; they stay shown, so they are still
  traversed from, counted and searched, and nothing is grouped until the user picks it.
  `KeepChangesInView` fits the canvas when other items are drawn; after a step it holds the item
  the step went from in place on screen and brings what the step brought into view without zooming
  in.
- **The server narrows, pages and counts the jobs.** The Jobs page (`features/jobs/`) never reads
  every job: `getScheduledJobPage` reads one page of the jobs a search, a project and a status
  keep, in the order the columns set, with how many the filters keep; `getScheduledJobSummary`
  gives the counts by state, the projects that have jobs (the Project filter's options) and when
  the history last gained a row; `getScheduledJob` reads the job open in the sheet or the form.
  Every admin scheduler read covers the scheduled jobs alone: the server keeps collaboration
  routines out of the lists, the counts, the stats and the history, so the page shows exactly
  the jobs it can act on.
  Every read of the page goes through `usePolledRead` (`hooks/use-polled-read.ts`): a new query
  or a refresh is a loud read, which replaces any read in flight and reports its failure, while a
  change or a poll reads quietly, keeps the rows when it fails, and never cuts a read in flight
  short. `useJobSummary` polls, faster while a run is going and at once when the browser tab is
  shown again. The job list and the open job follow that poll and `useJobActions`'s change count;
  the stats and the run history wait for the summary's first read and follow the history's last
  update. Both lists stay mounted, and only the one shown reads.
  Run history is read a page at a time with `getSchedulerHistoryPage`, which matches the jobs on
  the server as the job list does and says whether runs follow the page. The run views
  (`features/job-runs/`) read it, and so does the job's sheet (`features/job-details/`), whose
  overview stats and first page of runs share one read. A job's runs stay in the history after
  the job is deleted: such a run (`isJobDeleted`) shows the name stored on it (`getRunJobName`)
  as plain text, labeled Deleted, and a search finds it by that name, its job's id or project.
  A history row's `result` is `SUCCESS`, `FAILED` (a step of the pixel failed), `ENDPOINT_ERROR`
  (the scheduler endpoint did not run the pixel) or `SKIPPED` (run times a schedule dropped, kept
  as one row with their count and reason). `job-run-metrics.ts` owns the labels, the sentences,
  `getRunJobName` and `isRunStarted`, which every stat uses to leave skipped run times out of the
  runs it counts.
  A job's `group` is the id of the project it runs for, or `DEFAULT_JOB_GROUP` for none, and
  `getJobProjectName` (`features/job-status/`) is how the Jobs page names it
  (`getGroupProjectName` from a group alone, as the Project filter does). `JobProjectAvatar`
  pictures the project on the job list and in the Project filter, a schedule icon for a job of
  no project; the form shows `ProjectSelect`'s own image. The Jobs page's run chart draws
  `getSchedulerStats`'s `timeline`, slots the server starts in the viewer's time zone.
  Both lists draw `JobFilterBar` (`features/job-filters/`) and share one `JobFilters`, the
  search, project and status, held in the Jobs page's state and never stored. The run history
  adds the Started filter, `JobFilters.window`: the time back from now its runs started in, which
  a run count of the summary sets to the summary's window. Every filter goes to the server, which
  narrows the rows before it pages them, so the browser never filters a page. A job state on the
  run history keeps the runs of the jobs in it, so both lists show the same jobs. A status a list
  does not offer shows as All there (`getOfferedChoice`) and stays set for the other list.
  The add and edit form stays in `pages/jobs/`; the cron helpers it shares with the job list and
  the sheet live in `features/job-cron/`. The form offers Run on Startup, which sets a job to also
  run each time the platform starts, as every user of the Jobs pages is an admin. A job that waits
  for its last run (overlap `WAIT`) can take a wait limit, `maxWaitMinutes`: a scheduled run that
  would start more than that many minutes after its time is skipped and recorded as a `SKIPPED`
  row, while Run Now and startup runs always run; the form sends no limit for any other overlap.

## Styling

Follow [DESIGN.md](../../DESIGN.md) and [styling standard](../../docs/standards/ui.md#styling).
Client-specific targets:

- The shell is the shared [app shell](../../DESIGN.md#app-shell): `Navbar` is the `LayoutAppBar`
  (pages fill `navbar--left` and `navbar--right`), `Sidebar` in `app-sidebar.tsx` is the drawer,
  and `stores/page` holds its pin state. `/login` draws the shared `LoginForm` in the one sign-in layout; themes keep
  `loginHeroImage*` values but nothing shows them.
- `src/components/blocks-workspace/blocks/settings/**` (colour pickers, `custom/e-charts/**`,
  `shared/ColorPalatteSettings.tsx`) keeps literal hex because it edits user-chosen colour data
  ([DESIGN.md: Literal-colour carve-outs](../../DESIGN.md#literal-colour-carve-outs)); the rest of
  the file follows the tokens.
- Known follow-up: `components/engine/engine-metadata-display.tsx` keeps a local `BADGE_TONES`
  map; prefer `Badge` variants and status tokens when you touch it.

## Validation

```bash
pnpm --filter @semoss/client test
pnpm --filter @semoss/client type-check
```

Record the real type-check result and separate new failures from baseline ones; filtering to
touched paths can miss broken consumers. Check UI manually with `pnpm dev`.

## Reference

[architecture](../../docs/standards/general.md#architecture),
[file naming](../../docs/standards/general.md#naming), [state](../../docs/standards/react.md#state),
[state migration](../../docs/architecture/packages.md#state-migration),
[workbench](../../libs/workbench/AGENTS.md), [testing](../../docs/standards/testing.md),
[catalog dependencies](./src/features/catalog/dependencies/),
[dependency map](./src/features/dependency-map/),
[model serving](./src/features/model-serving/AGENTS.md),
[jobs](./src/features/jobs/), [job runs](./src/features/job-runs/),
[job status](./src/features/job-status/), [job filters](./src/features/job-filters/),
[job details](./src/features/job-details/), [job cron](./src/features/job-cron/).
