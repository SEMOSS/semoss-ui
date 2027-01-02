# Enterprise Usage And Activity

Admin settings route: `/settings/enterprise-usage`.

The route checks the authenticated admin role before creating an SDK `InsightProvider`. It waits for initialization before mounting report queries, and queries/downloads share that insight. Initialization failures remain visible instead of crashing the page.

Deploy this client with the corresponding SEMOSS backend changes:

- `AdminGetEnterpriseUsageReactor`
- `AdminGetEnterpriseUsageDetailReactor`
- `AdminGetEnterpriseUsageFilterOptionsReactor`
- `AdminExportEnterpriseUsageReactor`
- `prerna.auth.utils.EnterpriseUsageUtils`

The reactors register through the existing classpath discovery mechanism. A backend rebuild/restart is required; no RDF-map override or database migration is introduced.

## API boundary

The frontend sends typed requests to dedicated reactors. It has no SQL, database names, joins, or arbitrary query execution. All four reactors check `SecurityAdminUtils.getInstance(insight.getUser())` before reading a system database. The backend chooses an allowlisted source and view, binds all filter/identifier/date/pagination values in prepared statements, and applies a 30-second query timeout. The model and activity sources build fixed SQL and run it with the reusable `QueryExecutionUtility.ParameterizedQuery` and `flushRsToMap(engine, query, timeout)` overload, including result conversion and JDBC cleanup. The audit source builds a `SelectQueryStruct` on the audit trail and runs it with `QueryExecutionUtility.queryList(engine, qs, mapper, timeout)`, which compiles it into bound SQL and reads each column with its own type, so event times return as exact UTC instants.

`AdminGetEnterpriseUsage` accepts:

| Parameter | Values |
| --- | --- |
| `source` | `model`, `activity`, `audit` |
| `view` | `summary`, `trend`, `logs`; model only: `latency`, `feedback`, `ranking`; audit: `summary`, `logs` only |
| `startDate`, `endDate` | Inclusive calendar dates, at most 366 days |
| `user`, `app`, `engine` | Case-insensitive literal name/ID fragments; `=id` for exact ID drill-down |
| `dimension` | `user`, `app`, `engine` for ranking |
| `limit`, `offset` | Bounded non-negative pagination; at most 5,000 log records, 100 ranked entities (UI requests 20) |

`engine` is the shared model/engine filter, including exports. It matches `MESSAGE.AGENT_ID` for inference, `AUDIT_LOGS.ENGINE_ID` for activity across all engine types, and `USER_AUDIT_EVENTS.ENGINE_ID` for audit changes. The old `model` argument remains a compatibility alias; an explicit `engine` takes precedence. For the audit source, `user` matches the person who made the change or was denied, or the person a change was for, and `app` matches `USER_AUDIT_EVENTS.PROJECT_ID`; a fragment matches with the platform's `?like` search, where `%` and `_` are wildcards.

`AdminGetEnterpriseUsageFilterOptions` accepts `dimension` (`user`, `app`, `engine`), optional `search` or exact `id`, and bounded `limit`/`offset`. It returns `{ rows, hasMore, limit, offset }`, projecting only `ENTITY_ID`, `ENTITY_NAME`, and `ENTITY_TYPE` from the security catalog. The UI fetches 50 choices per page. User choices display authentication type, but usage filtering matches the ID across types because inference logs do not store a provider. Historical identities can still be entered as exact IDs. A newly introduced reactor requires a backend rebuild/restart so the startup classpath scan discovers it.

`AdminGetEnterpriseUsageDetail` accepts `source` and `recordId`. It resolves message pairing and user/model/room boundaries on the server. No body content is returned in overview, ranking, or log metadata requests. Audit logs also carry `TARGET_DISPLAY_NAME`, `TARGET_ENGINE_TYPE` and `TARGET_ENGINE_SUBTYPE`: the engine's or app's name as the catalog has it now and what picks an engine's logo (`AuditTargetCatalog`). For `audit`, `recordId` is an `EVENT_ID`, and the detail is that event's `OLD_VALUE`, `NEW_VALUE` and `DETAILS` for a change, or `ERROR_CODE` and `ERROR_MESSAGE` for a denied request, for an event the audit source lists only.

Read responses are `{ rows, limit, source }`. Missing/disabled databases and query failures are errors, not empty collections. The UI validates the response, restores documented nullable columns omitted by Gson, shows independently retryable source errors, and never substitutes a zero rate for a missing denominator.

## Metric definitions and provenance

| Metric | Definition |
| --- | --- |
| Model requests | Number of `MESSAGE` rows with `MESSAGE_TYPE = INPUT` |
| Input / output / total tokens | Recorded `MESSAGE_TOKENS` by message type / both types; null counts remain unavailable when all values are missing |
| Token coverage | Rows with recorded token counts divided by model message rows |
| Active users / apps / models / conversations | Distinct user / room project / message agent / room identifiers in matching inference rows |
| Average / p95 latency | Non-negative `RESPONSE_TIME` on RESPONSE rows only, converted from milliseconds; p95 uses nearest rank |
| Cache-read / cache-creation / thinking tokens | Provider-reported detail columns; not added to total tokens |
| Recorded cost | `SUM(COST_MICROS)`: what each call was billed when it ran, at its model's prices then, on its RESPONSE row; null for a call whose model had no known prices |
| Estimated cost | Rows logged before calls recorded their login type and cost (`USER_TYPE` and `COST_MICROS` null), added up per model and priced at the model's current base rates with `ModelUsageCost.costMicrosAtBaseRates`, as the usage limits' cost counters price them |
| Model cost / cost coverage | Recorded plus estimated cost, null when nothing was priced / requests with a recorded or estimated cost (`PRICED_REQUESTS`) divided by model requests |
| Message token parts | An INPUT row's tokens split into uncached input, cache-read and cache-creation tokens; a RESPONSE row's into visible output and thinking tokens, each capped by what is left, as a call is priced |
| Billed to | `BILLED_SOURCE_TYPE`, `BILLED_SUBJECT_ID` and `BILLED_SUBJECT_TYPE`, on both rows of a call, named with the shared `describeBilledTo` (`USER` is the Direct Limit); null with a login type is No Limit, and a row with neither was logged before calls recorded it |
| Positive feedback | Positive rated responses divided by rated responses, matching feedback on both message ID and type |
| Platform events / users / failures | Rows / distinct users / explicit false outcomes in `AUDIT_LOGS` |
| Activity success rate | Explicit true outcomes divided by known outcomes; null outcomes excluded |
| Previous-period benchmark | Immediately preceding period of the same number of calendar days; both windows are inclusive |
| Last-year benchmark | Same calendar dates one year earlier, clamping February 29 to February 28 when necessary |
| Custom benchmark | Explicit inclusive start/end dates, at most 366 days, using the same user/app/engine filters |
| Audit events | `USER_AUDIT_EVENTS` rows that are changes, `USAGE_LIMIT_UPDATE`, `PERMISSION_ADD`, `PERMISSION_UPDATE`, `PERMISSION_DELETE` (a grant whose end date passed is one, with the action `PERMISSION_EXPIRED`), `PERMISSION_BULK_GRANT`, `PERMISSION_BATCH_APPLY`, `ACCESS_REQUEST_APPROVE`, `ACCESS_REQUEST_REJECT`, the app and engine setting changes in `AuditEventType.SETTING_CHANGES` (`PROJECT_RENAME`, `PROJECT_DISPLAY_NAME_UPDATE`, `PROJECT_GLOBAL_UPDATE`, `PROJECT_DISCOVERABLE_UPDATE`, `PROJECT_TEMPLATE_UPDATE`, `PROJECT_METADATA_UPDATE`, and the same changes on engines except templates, as `ENGINE_...`), or denied requests, any row with `STATUS = DENIED` (`AUTHORIZATION_DENIED`, and denied audit reads) |
| Usage limit / access / setting changes | Events that are `USAGE_LIMIT_UPDATE` / the permission and access request changes / the app and engine setting changes |
| Denied requests | Events with `STATUS = DENIED`; `ACTION` holds what was tried and `ERROR_MESSAGE` why it was refused |
| People making changes / people denied / people affected | Distinct `ACTOR_USER_ID` of the changes / of the denied requests, and distinct `SUBJECT_USER_ID`; an event with no person, such as a change to the General Platform Limit, counts in none |

Model data comes from `ModelInferenceLogsDatabase.MESSAGE`, `ROOM`, `AGENT`, and `FEEDBACK`. Platform events come from `AuditLogs.AUDIT_LOGS`. Access, app and engine setting, and usage limit changes come from the audit trail, `UserTrackingDatabase.USER_AUDIT_EVENTS`, which records times in UTC; the audit source reads the report's dates as days in the server's time zone, as the activity logs keep them, and turns their bounds into UTC times, so a change counts on the day it was made. It needs user tracking enabled. Definitions were checked against the backend OWL creators and `ModelEngineInferenceLogsWorker` (which writes one INPUT and one RESPONSE record per normal inference and stores response time in milliseconds).

Lookups collapse duplicate room/model rows before joining. Grouping uses stable IDs rather than display names. Date filters use a half-open interval ending at midnight after the selected end date. Daily charts zero-fill quiet days; missing latency remains a gap. Input and response records can fall on different dates. Logs use stable row-number pagination; new writes can shift later pages, so pagination is not a transactional snapshot.

Inference includes chat, embeddings and other model methods. Vector `nearestNeighbor` messages are excluded. App attribution uses the room's recorded project, which may be missing or reflect its historical association. Activity logs can include operations also represented in inference logs; do not sum the two populations. Retention, logging configuration, asynchronous writes and provider support limit completeness.

Provider invoices, complete LLM failure rates, time to first token, department chargeback, quota utilization, and distinct human-versus-service adoption need additional authoritative telemetry/configuration. This dashboard does not estimate those values. Its cost is what calls were billed at the prices set on each model's Model Settings page, with older calls estimated at today's prices, not a provider's invoice. Feedback is about rated responses, not a platform-wide quality score.

## Exports

`AdminExportEnterpriseUsage` accepts `source`, `view` (`overview`, `ranking`, `logs`), `format` (`csv`, or `pdf` for overview), the applied date/entity filters, ranking `dimension`, and optional `comparisonStartDate` / `comparisonEndDate`. The server queries and renders every file; no client-supplied rows, SQL, file paths, or export limits are accepted. It enforces admin authorization and the configured exporter permission, then returns an insight-scoped `FILE_DOWNLOAD` key through the existing download flow.

- KPI CSV includes applied filters, current/benchmark dates, generation time, and definitions.
- Top-consumer CSV queries the top 20 on the server, with its scope included.
- Every cost is exported in US dollars (`..._COST_USD`, titled "Cost (USD)"), never in millionths of a dollar; the PDF adds a Model Cost card, a daily cost chart and cost columns.
- Log CSV queries the newest matching metadata records, up to 5,000, independent of the displayed page. Use narrower filters for larger datasets. The audit source exports this event log only, without old or new values or denial reasons.
- PDF is generated with the existing Flying Saucer renderer and JFreeChart dependency. It includes a branded executive summary, current/benchmark charts, KPI comparisons, both periods' daily tables, reporting scope, generation attribution and reference, repeated headers, page numbers, and metric definitions. All dynamic text is escaped, chart images are generated in memory, and message bodies are excluded.
- CSV quotes delimiters/newlines and neutralizes spreadsheet formulas. PDF markup escapes all dynamic data.
- Export branding is resolved on the server from the active theme's `brand.name`, then the legacy top-level `name`, with `SEMOSS` used only when no valid name is configured. The PDF wordmark and repeated page headers/footers use that name as escaped text; CSV includes it in the report scope.
- Source files and static labels use ASCII characters. The backend currently compiles Java with `cp1252`, so non-ASCII test data uses Unicode escapes. Runtime Unicode is preserved: CSV explicitly writes UTF-8 with a BOM; the PDF renderer consumes a character reader and embeds the existing OpenPDF Liberation Sans font with Identity-H encoding. PDF glyph coverage follows that font (including extended Latin, Greek, and Cyrillic); scripts outside its coverage require an appropriate additional font. Do not convert runtime strings to ASCII or round-trip them through the default charset.
- Each export attempt emits the authenticated actor, scope, generation outcome, and row count through the existing engine logger / audit appender. This records file generation, not download completion; persistence depends on audit logging configuration.

## Dashboard Interaction And Comparisons

Overview lands on platform activity. Token Consumption is a separate tab with model KPIs and trends, including Model Cost, Cost Coverage, a Cost breakdown (recorded, estimated, total and priced requests) and a daily cost chart. Top consumers list each one's cost, with Token Share and Cost Share bars: each consumer's part of all tokens and all cost in the period, from the model summary, so the bars add up to at most 100% (`usage-share-bar.tsx`), and the message log breaks each message's tokens into their parts and shows a call's cost on its response row and whom it was billed to (`usage-billed-to.ts`). Access, Settings & Limits (`usage-changes.tsx`) shows the audit source, which reads access changes, app and engine setting changes, usage limit changes and denied requests: its counts, a paged log with who made each change or was denied and whom a change was for (the shared `PersonIdentity`), a denied request's attempted action, and, once an event is opened, a change's before and after or why a request was denied. Each dashboard queries and exports only its selected logging source. How the numbers are gathered and counted sits under About These Metrics at the bottom (`usage-metric-notes.tsx`), collapsed until opened. Each tab shows its data with no paragraphs about it: how to read a view sits behind the info button beside its title (`usage-notes.tsx`), a short list in a popover, and the comparison line keeps its dates visible with the same button for how periods are compared.

Date Range offers Last 7/30/90 Days and Custom. Presets populate draft dates; Custom exposes start/end inputs. Entity dropdowns also edit the draft. Apply Filters highlights when dates or entities differ from the applied scope and commits them together. Search only queries the catalog. Applied filters remain visible above all tabs.

Charts use the existing Apache ECharts dependency with SVG rendering and resolved UI theme tokens. Native hover tooltips show actual current and benchmark dates and values. Dragging a date brush applies that current-period range across tabs; a simple click does not filter. The selection is a transparent outline; ECharts' unrelated rectangle/lasso/keep/clear toolbar is disabled. A compact Reset control on each filtered chart restores the base date window. Top-level custom dates provide a keyboard/touch alternative to dragging; the expandable Daily Data table exposes exact values.

Both complete comparison windows are displayed. Equal-length windows align by ordinal day with current calendar-date labels. Unequal windows use Day 1, Day 2, etc.; the shorter series has gaps outside its period. Volume KPI changes (requests, tokens, activity events) use daily averages when lengths differ, while displayed KPI totals remain full-period totals. Distinct users/apps/models/conversations are not divided by duration or assigned a misleading percentage change. Both day counts and these definitions are shown beside the benchmark selector. Unequal-period exports include total values, day counts and daily averages for additive metrics.

## Validation

Frontend: `pnpm --filter @semoss/client test src/features/enterprise-usage`, focused Biome check, client production build and full client type-check. The workspace has unrelated baseline type errors; inspect the full type-check output rather than only new files.

Backend tests in the SEMOSS repo: `EnterpriseUsageUtilsUnitTests`, `AdminGetEnterpriseUsageReactorUnitTests`, `AdminExportEnterpriseUsageReactorUnitTests`, and `QueryExecutionUtilityUnitTests`, including the audit source's counts, filters, pages, UTC times, dates read in the server's time zone, denied requests and detail. They cover real H2 query execution, paired-message counts, duplicate lookups, inclusive date edges, null telemetry, literal search, exact-ID scoping, all report views, message detail, caps, JDBC resource cleanup, non-admin denial, exporter policy, real CSV/PDF output, and generation audit events. H2 is verified; custom system-log database dialects should be integration-tested before rollout.

Before handoff, scan all feature-owned source/tests/docs and added lines in shared files for non-ASCII characters (`rg -n '[^\x00-\x7F]' <paths>` should find none). Export regressions verify Unicode CSV data, PDF text and per-page themed branding; run the backend tests with the configured `cp1252` source encoding and a non-UTF-8 JVM default as well as UTF-8.

Browser verification uses synthetic log responses and the actual UI: populated/error/empty states, mobile and desktop layout, model-to-message drill-down, Escape dismissal, focus return, and light/dark theme tokens. It is not an authenticated production-data or screen-reader audit.

## Cost tab

The Cost tab (`usage-cost.tsx`), next to Overview, shows cost by application with each application's users beneath it. It is a view of the separate `semoss-cost` add-on, framed in the page, not a report of this feature's own reactors: the add-on reads SEMOSS usage metadata and keeps its own ledger, budgets and alerts. A system owner sees every application and every user. The page is already admin-only, so no one else reaches the tab.

The tab is off until `public/cost-plugin.json` (served at `./cost-plugin.json` and read with `cache: "no-store"`, so it can change without a rebuild) turns it on:

```json
{ "enabled": true, "url": "https://costs.example.com" }
```

`url` must be an HTTPS origin, or `http://127.0.0.1` / `http://[::1]` for local development, with no credentials, path, query or fragment (`cost-plugin.ts`). Anything else shows a configuration problem and frames nothing. The frame opens `<url>/embed/applications`, with `referrerpolicy="no-referrer"` and a sandbox that allows scripts, forms, popups and the add-on's own origin, but not top-level navigation.

The add-on has no sign-in of its own. It takes the SEMOSS session cookie the browser sends, asks SEMOSS who that is, and applies SEMOSS's permissions, so a person who is signed in to SEMOSS is not asked again. That only works when the browser sends SEMOSS's cookie to the add-on: serve it where that cookie reaches it, under the SEMOSS address or on a host SEMOSS's cookie is scoped to. Browsers do not send a cookie to a framed page on another site. One thing must be set on the add-on for the frame to load:

- `SEMOSS_COST_FRAME_ANCESTORS` names this app's origin. Without it the add-on forbids all framing.

If the frame stays blank, open it in its own tab to see whether the add-on says the person is not signed in to SEMOSS, and check that the cookie reaches the add-on's host or path.

The shared usage filters hide on this tab, since the framed page has its own dates.

### Native cloud summary (same-origin proxy)

When the deployment's reverse proxy sends a path on this app's own origin to the add-on, the tab also draws a cloud summary natively, with this app's components and ECharts, above the frame:

```json
{ "enabled": true, "url": "https://costs.example.com", "apiPath": "/cost/" }
```

`apiPath` (`cost-plugin.ts`) is a path on this origin: it starts with one `/`, holds only letters, digits and `/ _ . -`, and has no `..`, query or fragment. A trailing `/` is added. Either `url` or `apiPath` may be left out, but an enabled plugin needs one. With only `apiPath` there is no frame.

The summary (`usage-cloud-summary.tsx`, `cloud-trend-chart.tsx`) is read with `GET {apiPath}platform/cloud/summary?start=…&end=…` (`cost-summary.ts`) and `credentials: "same-origin"`. Because the request stays on this origin there is no CORS and no second sign-in: the browser sends the SEMOSS session cookie, and the add-on asks SEMOSS who it is (a read, so the add-on may adopt the login). The cookie's `Path` must cover the proxy path, and only SEMOSS administrators receive data (403 otherwise, shown as a plain message). The last 7, 14 or 28 closed days (UTC, today excluded) are shown.

It draws one card per cloud the add-on has turned on, each its own line chart, service table and notes. Clouds are separate figures on their own basis: nothing adds them together. A day with nothing priced is unavailable, not zero: the chart leaves a gap, the table says "Unavailable", and the tooltip says how many lines have no price. The response is checked field by field and anything unexpected is refused rather than guessed.

#### Administrator additions to the native summary

Above the cloud cards, and only when `apiPath` is set, the Cost tab shows **Data And Alerts** (`usage-platform-status.tsx`). It reads two more GET routes of the plugin, `platform/status` and `platform/alerts?scope=shared` (`platform-status.ts`): when each kind of SEMOSS usage (model calls, database queries) was last imported, in UTC, and flagged when it is older than two days or has never run, because spend only moves when usage is imported and a stopped import would otherwise look like a quiet month. It also shows a failed automatic sync with its reason and the budget alerts that are open (acknowledged ones are counted, resolved ones hidden). Acknowledging an alert needs the plugin's own token, so it is done in the plugin. The two reads are independent; one failing leaves the other.

The cloud cards (`usage-cloud-summary.tsx`) take a period of 7, 14 or 28 days, **This Month** (the completed days so far, off on the first of the month) or **Last Month**. The plugin reads at most 31 days at a time, so nothing longer is offered. Each period is read together with the one before it (`cloud-periods.ts`): the same number of days right before a day count, the same days of the month before for This Month, and the month before for Last Month. Each card then shows, for that cloud alone, its estimate against the period before and the five services that moved the most (`cloud-compare.ts`). Only known amounts are compared; a service with nothing before it reads "Nothing Before" and never a percentage. The change is withheld, with the reason, when the earlier period has no estimate or when the two periods have estimates for a different number of days, since that difference would be a gap in the data and not a change in spend; when both periods are equally partial, or differ in length, the card says so beside the figures. Lines with no price are said to be left out of both periods. The earlier period is its own read, so if it fails the cards still show. Each card also says for how many days it has estimates and the latest day, and downloads its daily estimate and its services as CSV (`cloud-csv.ts`, built in the browser; a blank cell is unavailable, never zero; formulas are made inert; one cloud per file). Nothing is added across clouds.

### Owner cost tab (app settings)

An app's owners get a **Cost** tab in the app's own settings (the Settings panel of the notebook, skill, agent, blocks, code and automation workbenches), beside Audit Trail. It uses the same `cost-plugin.json` and the same `apiPath`, so nothing more is configured. The tab appears only when all of these hold: the person's role on the app is Owner (an administrator who is not an owner does not see it), the plugin is turned on, and `apiPath` is set. Otherwise the tab is simply absent and nothing is fetched for people who cannot use it.

The panel (`features/app-cost/app-cost-panel.tsx`) reads `GET {apiPath}platform/owned/summary?start=…&end=…` (`owned-summary.ts`) the same way the cloud summary is read: same origin, the browser's own SEMOSS login, no CORS. Unlike the cloud summary it is not limited to administrators; the plugin lists an app only when SEMOSS says the caller owns it, and the panel shows the app whose settings are open.

It shows two separate figures, **Recorded Cost** (what SEMOSS recorded for model calls) and **Usage Estimate** (from usage and the administrator's rates, not an invoice), each with its own daily chart and daily table, a table of the resources the app used, and a Models table with each model's responses, input and output tokens, and median and 95th-percentile latency (`app-model-usage.tsx`). The two costs are never added together. Token counts nobody reported read "Unavailable", input tokens can be lower than the true total when a request was not logged (the table says how many responses have no count), and the plugin withholds a latency until at least 5 responses report one, which the table words as "Too Few Responses". A plugin older than the model figures sends no `models`, and the table is not drawn. An amount nobody could price is "Unavailable", never $0.00, and the panel says how many operations have no price and that a SEMOSS administrator can set a rate. The figures are summed over everyone who uses the app: no user and no individual request is shown. The last 7, 14 or 28 closed days (UTC, today excluded) are available. Before the plugin has synced any usage the panel says so. Amounts under one dollar keep up to four decimals, so a few model calls do not round to a misleading cent.

Around those figures the panel adds, for the owner only:

- **Monthly budget** (`app-budget-card.tsx`), above the charts. It is a watch, not a cap: nothing is stopped or billed, and an alert is shown only here. The owner sets an amount, picks whether it counts the cost SEMOSS recorded or the usage estimate (never both), and a warning percentage. The card shows spend against the budget from known costs, a pace to the end of the month, alerts, the biggest resources, how old the imported usage is, the time zone the month is counted in, and when the budget was last changed. Where the last 28, 14 or 7 days have a known cost, the form offers a starting amount (that cost scaled to 30 days) that the owner can take or leave. Removing a budget asks first. A budget names no user, and the plugin does not return who set it, so the card cannot say who changed it.
- **This month so far** (`app-month-so-far.tsx`), without needing a budget: the completed UTC days of the calendar month and, from the third completed day and only for a figure that is known, where the month would end if the rest cost what these days averaged. It is labelled as a pace from known costs, not a forecast. It is not shown on the first of the month.
- **Comparison** (`app-period-change.tsx`): the days shown against the same number of days right before them, for recorded cost, usage estimate and operations. An amount that is unavailable in either period is not compared, a period with nothing before it is reported as new rather than as a percentage, and nothing is compared when the earlier period has no usage (it may simply not have been collected). If the earlier period cannot be read, the rest of the panel is unaffected.
- **CSV download** (`app-csv-download.tsx`, `owned-csv.ts`): the daily values and the resource table, built in the browser from what is on screen. A blank cell means unavailable, never zero; recorded cost and usage estimate are separate columns; text that a spreadsheet would run as a formula is made inert; the file holds neither a user nor a request.

The panel makes up to three reads of the summary (the days shown, the days before them, and the month so far), and the budget card reads its own route.

