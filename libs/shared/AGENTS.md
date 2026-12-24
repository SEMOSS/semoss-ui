# AGENTS.md - @semoss/shared

> **Inherits from:** [root AGENTS.md](../../AGENTS.md): non-negotiables, task skills, and [standards](../../docs/README.md#standards).

## Purpose

Domain components, adapters, and types that more than one app needs: the app shell, sign in, the
file explorer, Monaco wrappers, engine/MCP/prompt/skill UI, members, usage limits, chat reply
parts, tool views, the activity log. **Check here first** before building a domain component in an app.

## Boundaries

- Generic helpers belong in [@semoss/utility](../utility/AGENTS.md); backend transport uses the
  SDK.
- Composes `@semoss/ui` per-path imports; not a second component library or token source. The
  backdrop scene is not here: each app paints its own
  ([carve-out 6](../../docs/standards/ui.md#carve-outs)). Promote a composite
  here only when more than one app needs the same domain contract.
- No state library. Shared state uses `StoreState` ([state standard](../../docs/standards/react.md#state));
  migrate the listener set in `hooks/use-catalog-image.ts` when touched.
- Source-only: consumers compile it. Do not rename an exported path without updating `exports`.

## Invariants

- **Features live in `src/features/<feature>/`** with an `index.ts` barrel and `<feature>-<what>`
  file names: `agent/` (the agent form and viewer), `layout/` (the app shell as `layout-app-*`, and `layout-entity-header`), `login/`,
  `mcp/` (`MCPSelector`, its `MCPListItem` picker rows and `MCPCard` grid, and the MCP mappers in `mcp-utils`), `engine/`, `relative-time/` (`RelativeTime`: a backend time, which is UTC, as the compact label with the full local time in a tooltip), `import/` (the one kit every import page and create form lays out with, catalog or form: `ImportHeader`, `ImportSearch`, `ImportGrid`/`ImportGridItem`, `ImportGroup`, `ImportTile`, `ImportUploadDialog`, `ImportSection`, `ImportAdvanced`, `ImportField`, `ImportTagsField`, `ImportEmpty`, `ImportLoading`, `ImportActions`; the client engine catalogs and forms, the agent form and both apps' New Agent pages use them), `permissions-guide/` (`PermissionsGuideButton`, an access page's one way into How Permissions Work, which goes on to usage limits on a model; a card on the page explains only itself). Older domains still sit in `components/`; move one into `features/` when you touch it.
- **Sign in is the session's, never an insight's.** A host calls `Session.initialize()` once (after
  `Env.update` and any `waitForEmbedAuth()`) and mounts its `InsightProvider` after sign in.
- **Components, not pages.** Export components such as `LoginForm` and the app shell parts; each
  app composes its own pages (its `/login` page or gate redirects itself once `AUTHENTICATED` and
  takes Retry from `useSessionRetry()`) in the one layout ([DESIGN.md: Sign In](../../DESIGN.md#sign-in)).
- **New catalog names** use `CatalogNewFormInput` for React Hook Form or `CatalogNewInput` for
  controlled fields in `features/catalog/`. Availability is advisory and never blocks submission.
- **The login form's strings are the shared `login` namespace.** Every app that can show it lists
  `login` in its loader map's `ns`, since it renders before anything else loads.
- **One app shell.** Every app's top bar, menu button, and brand come from
  `features/layout/`; each app draws its own navigation drawer from libs/ui `Sidebar` parts ([DESIGN.md: App Shell](../../DESIGN.md#app-shell)). The app owns the
  pinned and open state, its persistence, and the translated labels. The apps' drawers hand focus back
  to the element with `data-slot="layout-app-menu-button"`, so an app renders one
  `LayoutAppMenuButton` at a time.
- **`PersonIdentity` is the only way to show a person.** Extend it; do not build another row or
  avatar. A stack of bare avatars is the one exception.
- **Known follow-up:** `components/chat/`, `components/monaco/`, and `components/paired-file-upload/`
  still duplicate `@semoss/ui` parts (`trace`/`message`, `code-editor`, `file-dropzone`); use the
  ui parts in new code.
- **The old file editors are gone.** Never reintroduce `FileEditor` or bespoke viewers here; use
  `@semoss/panels` file panels or `useFilePanel`/`useFileBuffer`. `components/notebook/` stays.

## Validation

```bash
pnpm check
pnpm --filter @semoss/client type-check   # compiles shared from a consumer
```
