# Collaboration — Technical Guide

Working reference for implementing tasks in `@semoss/collaboration`
(`packages/collaboration`). Summarizes purpose, architecture, and conventions.
Authoritative detail lives in [README.md](../README.md), [PRODUCT.md](../PRODUCT.md),
[src/features/work-thread/README.md](../src/features/work-thread/README.md), and `docs/*.md`.

## 1. Purpose

A **personal SEMOSS workspace web app**, led by each person's own Digital Twin (private package, Vite + React 19, port `5180`).
It unifies, for one signed-in user:

- **Chat** with SEMOSS agents (rooms, streaming runs, tool approvals, files).
- **Brief / landing overview**: composer, "Needs you" actions, calendar ("Your day"), "Handled", Brain reviews.
- **Work**: topics, action items (Open/Waiting/Handled/Snoozed), source threads, topic sessions, goals and notes.
- **Brain**: people, topics, thread context, review queue, memory, and Microsoft source readers/imports (Outlook, Teams, Calendar).
- **Routines**: scheduled agent runs with results in Routines. Users can enable the daily brief and Executive Email Assistant or add their own routines.
- **Settings**: About you (profile), Appearance, Rules (context/ingestion), Data reset. VIPs are on Brain's People page.
- **Onboarding**: topic setup/filing flow (`features/onboarding`).

There is no backend in this package; it talks to the existing SEMOSS backend via
pixel reactors. Frontend-only changes are the norm (README states "no backend changes needed").

## 2. Stack and workspace dependencies

React 19, react-router 8 (data router, lazy routes), Lexical (rich email/composer editors),
DOMPurify, lucide-react, Tailwind via `@semoss/ui` (per-path imports such as `@semoss/ui/button`).
Internal deps: `automation, connectors, i18n, panels, sdk, shared, ui, utility, workbench`.
Path alias `@/` → `src/`. Generic helpers belong in `@semoss/utility` (search before adding).

Bootstrap (`src/app.tsx`): `Env.update` (MODULE/ENDPOINT/APP/ACCESS_KEY/SECRET_KEY) →
`I18nextProvider` → `ThemeProvider`
(storage key `smss-ui-theme-collaboration`, default light) → `Router` + `Toaster`.
`src/main.tsx` calls `void Session.initialize()` before the first render (after `app.tsx` set
the module).

Sign in is the SDK's `Session`, not an insight: `AuthorizedLayout` gates on
`useSession((state) => state.status)` (spinner while `INITIALIZING`, `/login` when
`UNAUTHENTICATED`, `ErrorPage` with Retry from the SDK's `useSessionRetry` on `ERROR`), and the login page renders
the shared `LoginForm` in the one sign-in layout and redirects once `AUTHENTICATED`. The app's `InsightProvider` mounts inside `AuthorizedLayout`,
after sign in, and the shared `InsightReadyGate` holds the pages until that insight is made, so
`useInsight().actions.run`, `insightId` and `isAuthorized` keep working below it. Nothing
outside the gate (`RootLayout`, `/login`, `ErrorPage`) may call `useInsight()`. Log out with
`useSession((state) => state.logout)`, never `actions.logout`, which the gate does not hear.

## 3. Directory map

```
src/
  app.tsx, main.tsx, index.css
  components/     common (agent-avatar, empty-view), layouts (root, authorized)
  lib/            pixel.ts (callPixel/pixel), workspace-paths, lexicon, person-name, typeface
  pages/          THIN route pages + route-config.tsx + router.tsx
  types/          agent, origin, session
  features/
    collaboration/  shell (frame, drawer, header), search, Work+Brain UI, shared session state
                    (state/, live/, api/, providers: thread-history, thread-insights, work-updates)
    dashboard/      landing brief, selectors, search contracts, chat history, topic sessions,
                    room↔source associations
    daily-chat/     landing/new-chat composer, drafts cache, new-chat controller/workbench
    rooms/          RoomSession (conversation owner), composer, agent-run API, uploads, source-import
    messages/       transcript rendering (markdown, tool parts, streaming)
    tools/          tool-call cards, approvals, tool workbench, email draft cards
    runs/           agent-run inspector/cards
    delegations/    delegation request/reply/approval cards
    agents/         agent directory, schemas, capability picker
    thread-assistant/ pure helpers: thread context, settings, model resolution, draft proposals
    work-thread/    README only + shared agent selector / thread-insight hook
    connectors/     Microsoft adapters (Outlook/Teams/Calendar), email draft forms, sources view
    room-connectors/ adapters hosting @semoss/connectors viewers inside the room workbench
    room-email/     per-room email editors, proposals, send approvals, source readers
    email/          Lexical email editor, sanitized HTML body rendering
    routines/       system and custom routine forms, APIs and run history
    settings/       settings panel + sections
    onboarding/     topic setup flow
```

Rule: **pages stay thin**; logic lives in features. Cross-feature imports use `@/features/...`.

## 4. Routing (`src/pages/route-config.tsx`)

Tree: `RootLayout` → `AuthorizedLayout` (session gate + app `InsightProvider`) →
`CollaborationLayout` (shell) → lazy pages; `/login` sits beside `AuthorizedLayout`.

| Route | Purpose |
| --- | --- |
| `/` | Landing overview + compact composer |
| `/routines` | Routines workspace |
| `/work`, `/work/all`, `/work/waiting`, `/work/done` | Topics / global work lists |
| `/topics/:topicId` | Topic workspace (Actions, Threads, Sessions, goals, notes) |
| `/topics/:topicId/contents` | Add or remove a topic's emails, chats and linked files by hand (`features/topic-contents`): live Outlook folders, Brain's threads, Digital Twin chats, OneDrive and Teams files |
| `/work/topic/:id`, `/brain/topics/:id` | Redirect to `/topics/:id` |
| `/thread/:id` | Source-import bridge; `room:`-prefixed id = saved room |
| `/brain`, `/brain/sources`, `/brain/people[/:id]`, `/brain/threads[/:id]` | Brain |
| `/settings/{about-you,appearance,rules,data}` | Settings (legacy `/settings`, `/brain/profile`, `/settings/dashboard` → About you) |
| `/room` → Work; `/agents/*` → Brain; `/brain/topics` → `/work/topics` | Legacy redirects |

New routes: add to `route-config.tsx` with `lazy` import of a thin page; keep legacy links valid.

## 5. Core architecture concepts

### 5.1 RoomSession — the single conversation owner
`features/rooms/room-session.ts`. Every conversation (new chat, saved room, imported source,
topic chat, routine room) uses one `RoomSession` on the existing Playground harness:
collaboration rooms, `RunAgent`, streamed events, approvals, cancel, reconnect.
- Each room owns an **isolated insight** (files, uploads) and composer draft.
- New chat: agent/settings stay local until **first send**, which creates the room once
  (uncertain submissions must reconcile before re-send; failures keep draft/attachments/upload receipts).
- Room options (`PlaygroundRoomOptions`, zod-validated in `api/room-schemas.ts`) store settings and the
  `source` descriptor only (identity, saved file ref, message envelope metadata) — never bodies.
- Agent turns: `api/agent-turn-controller.ts` + `agent-turn-registry.ts` (idle controllers evicted).
- While a run works the composer stays open. A message sent then goes out with a `delivery`: `steer` (Send, Enter) is
  read by the working run at its next step; `after` (Send After, Alt+Enter) waits and runs as the next turn. It has no
  turn of its own until then: the controller's `queue` (the SDK's `AgentQueueStore`, one per room) lists what waits,
  and the saved conversation shows a read message where the agent read it. Email mode never sends this way.
- Do **not** introduce a parallel thread or chat session.

### 5.2 Landing/new chat (`features/daily-chat`)
Landing composer is source-free with a closed workbench; first send pushes the canonical saved-room route
and consumes the landing draft. Unsent drafts are cached in-memory per history entry (Back/Forward restore).
Late preparation must never redirect over the current page. A topic's "Ask about this topic" composer has its own draft and
must confirm the room↔topic link before first send.

### 5.3 Source import (`features/rooms/source-import`)
Opening a Brain/Outlook/Teams/Calendar source: read permitted history (Brain: all 100-message pages, dedupe by id,
oldest first; Teams latest 30; Outlook selected email; calendar one event) → create room → upload one Markdown
snapshot into the room insight → queue it for first user request. Never starts an agent request. Exclusions and
ingestion rules applied first; display HTML never goes to the agent; attachment names only. Concurrent opens of
the same source share a pending import; later opens create fresh rooms. Failed imports retain room + receipt.

### 5.4 Work/Brain session (`features/collaboration`)
Shared session (`state/collaboration-session.context.tsx`, `live/live-session.tsx`) backed by existing `Brain*` and `Work*`
reactors (e.g. `BrainSaveTopic`, `BrainListPeople`, `BrainImportMail`, `BrainGetThreadMessages`, `BrainSaveMemory`,
`BrainStartTopicReview`, `WorkItemsList`, `WorkUpdateItem`, `WorkSummarizeThread`, `WorkSearch`, routine reactors
`Work{Get,Save,Run}{Inbox,ExecutiveEmail}Routine`, `WorkOpenRoutineRoom`, routine sharing
`Work{ListCustomRoutineShares,ShareCustomRoutine,UnshareCustomRoutine,ListSharedRoutines,AddSharedRoutine,RemoveSharedRoutine}`).
Connected edits sync to backend; sample records stay local.
Providers: thread history, thread insights, work updates (refresh summaries/actions without remounting readers).

### 5.5 Microsoft connectors (`features/connectors`, `room-connectors`, `room-email`, `email`)
Uses `Microsoft*` reactors and `oauth("microsoft")`. Bounded reads: Outlook ≤20 headers (1/7/30/90 days),
Teams ≤20 chats / 30 messages, Calendar ≤30 events next 7 days (UTC). Lists omit bodies; reading caps at
12,000 chars. Drafts: Lexical → sanitized HTML; reply/forward create native drafts; reply recipients editable and verified
before save; **save never sends**; send saves envelope first then sends that draft; uncertain outcomes require an
Outlook check; delete moves to Deleted Items; Teams sending unsupported. HTML display: DOMPurify + sandboxed
script-free iframe with CSP, remote images need consent, 128 Ki cap.
Workbench rail (Files → Emails → Calendar) hosts `@semoss/connectors` viewers via `room-connectors` adapters;
the workbench itself stays independent of connectors/auth.

### 5.6 Tools and approvals
`features/tools` renders tool calls, approval panels, tool-UI frames, memory/email-draft cards; `delegations` handles
people delegation. `CompleteGoal` auto-closes goals; `Remember` creates/updates memory (`replaces`, topic links).
Email tools (`ComposeEmail`, `SendEmail`) produce room-owned editable drafts; restored proposals never auto-open panels.

### 5.7 Routines
Both [system routines](../src/features/routines/system-routines.ts) start disabled. Users choose days, time and
time zone. The Inbox daily brief agent has a configurable lookback of 1 hour to 30 days, with a default of 24 hours.
The Executive Email Assistant always reviews the last 24 hours. It saves threaded replies to Outlook Drafts and
shows its report in Routines. The server owns its instructions and the form offers no email delivery option.
Sharing a custom routine (`routine-share-dialog.tsx`, `use-routine-share-source.ts`, `shared-routines-tab.tsx`,
`api/routine-shares.ts`): the owner names people who have an account (shared `MembersTable`, always `userId` + `userType`)
and ticks whether its reference documents go along. Each person finds it under **Shared with me** and adds it as their
own copy: turned off, in their time zone, without the skills, tools or agent they cannot use. Nothing is linked afterwards.
The shell reads the list once (`useRoutineShares` in `dashboard.context.ts`), so the menu's count and the tab agree.

### 5.8 Search (⌘/Ctrl K)
Server chat-name/message search + loaded Work/Brain records + calendar week + Outlook sender/subject + pinned apps;
dedupe, ignore stale responses, isolate category failures, surface limits (5,000 actions/threads/people; 1,000 topics).
Code in `features/collaboration/components/collaboration-search.tsx`, `features/dashboard/use-workspace-search.ts`.

## 6. UI/design conventions

- Reuse `@semoss/ui` components, semantic tokens, Geist typography; no new theme/palette (see repo `DESIGN.md`).
- Shell: the shared app shell ([DESIGN.md: App Shell](../../../DESIGN.md#app-shell)), composed in
  `CollaborationFrame`. `CollaborationHeader` is the `LayoutAppBar` (52px, no fill or blur);
  `CollaborationNavigation` puts the app's groups in its own 288px drawer, built from the libs/ui `Sidebar` parts. There is no
  floating sidebar and no thread icon rail.
- Pinning: from 1024px the drawer pins beside the page, per account (`useNavigationPreferences`,
  saved under its rail-era `isCollapsed` name); below that it always opens over the page from the
  menu button. Workbench pages (rooms, a topic's contents, a twin's contents, persona interviews)
  start unpinned, and pinning there lasts only until the next page.
- Room controls render into a stable target in the bar's start (`CollaborationHeaderContext`), so
  they keep their conversation context; a room's title takes the brand's place.
- Conventions from [DESIGN.md: Kit Conventions](../../../DESIGN.md#kit-conventions): user messages
  are tinted `Bubble`s, topic chips are `Badge variant="tag"`.
- 44px min touch targets, workbench compact < 768px, calendar agenda < 640px.
- Conversation editors/drafts stay mounted across pane changes.
- Rendering the brief/chat must not start agent work.
- Repo rules apply: see the root `AGENTS.md` (non-negotiables, task skills) and `docs/standards/`.
  Don't edit `pnpm-lock.yaml`, `pom.xml`, `*.local`.

## 7. Dev, test, validate

```bash
pnpm dev:collaboration                       # port 5180
pnpm --filter @semoss/collaboration type-check
pnpm --filter @semoss/collaboration test      # vitest (jsdom, vitest.setup.ts)
pnpm --filter @semoss/collaboration build
pnpm dlx knip --workspace @semoss/collaboration
pnpm biome check <changed files>
```
Env: `ENDPOINT`, `MODULE` (usually `/Monolith`), `APP`, `ACCESS_KEY`, `SECRET_KEY`; optional HTTPS dev via
`SEMOSS_DEV_ORIGIN`, `SEMOSS_DEV_PFX`, `SEMOSS_DEV_PASSPHRASE` (binds 127.0.0.1 only; `dev-server.ts`).
Known baseline per README: a handful of pre-existing test failures and ~13 fixture type errors — compare against baseline,
don't "fix" unrelated ones. Tests sit next to sources (`*.test.ts(x)`).

## 8. Implementation checklist

1. Locate the owning feature (section 3); keep pages thin.
2. Conversation behavior → extend `RoomSession`/rooms, never add a second session.
3. Backend: reuse existing reactors via `lib/pixel.ts`; validate responses with zod schemas.
4. Guard against stale async results, double submits, navigation-after-unmount; preserve drafts on failure.
5. Respect bounds/exclusions/sanitization rules for Microsoft and source content.
6. Add/adjust colocated tests; run type-check, tests, Biome on touched files.
7. Update README/docs when behavior described there changes.

## 9. Notes

- `useRemoteBrowserSession.ts` (attached snapshot) is **not** part of this package; no references were found under
  `packages/` or `libs/`.
