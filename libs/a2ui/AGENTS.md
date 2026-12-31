# AGENTS.md - @semoss/a2ui

> **Inherits from:** [root AGENTS.md](../../AGENTS.md): non-negotiables, task skills, and [standards](../../docs/README.md#standards).

## Purpose

Agent-generated interfaces on [A2UI 1.0](https://a2ui.org): the one catalog an agent may draw from,
the checks a payload must pass before anyone sees it, and `A2uiSurfaceHost`, which renders a checked
surface with `@semoss/ui`. `@semoss/shared` wires it to tool calls; the apps never import it directly.

## Features

| Folder | Owns | Imports |
|---|---|---|
| `payload/` | Pure model: limits, request schema, safety scan, graph and input rules | `@semoss/utility`, `zod/v3` |
| `catalog/` | Catalog id, component and function names, layout vocabulary, the composed `Catalog`, helpers every component shares | SDK, `basic-catalog/`, `semoss-catalog/` |
| `basic-catalog/` | The A2UI basic components (layout, inputs, `Image`, `Video`, `AudioPlayer`, `Icon`, `Modal`) | `catalog/`, `media/`, `@semoss/ui/<file>` |
| `media/` | Media policy and the per-surface gate: what a URL may load and the "Show media" placeholder | `@semoss/ui/<file>` |
| `semoss-catalog/` | SEMOSS display components: `Heading`, `Grid`, `Stat`, `Badge`, `Callout`, `Table`, `ComparisonTable` | `catalog/`, `@semoss/ui/<file>` |
| `surface/` | Payload to live surface: `createA2uiProcessor`, `useA2uiSurface`, `A2uiSurfaceHost` | `payload/`, `catalog/` |

## Boundaries

- **Never import `@semoss/shared`, `@semoss/sdk`, or an app.** The tool view and its outcomes live in
  `@semoss/shared`; this package knows payloads and surfaces only.
- **One catalog, id `urn:semoss:a2ui:1`.** The spec's basic-catalog URL is accepted as an alias and
  rewritten to it by the payload schema. The backend's `A2uiPayloadValidator` accepts both ids,
  the same 25 components, and the same limits. Change a name, a limit, or a prop in both repositories;
  `catalog.test.ts` pins the names and `catalog.allowlist.json` pins the schemas.
- **Agent text never runs.** The agent only picks from the catalog; nothing it writes is executed.
  - Functions: only the names in `catalog-components.ts` (validators, `and`/`or`/`not`, `formatString`,
    `formatNumber`, `formatCurrency`, `formatDate`, `pluralize`, `@index`, `openUrl`). `payload-safety.ts`
    rejects every other `@call`, `functionCall` anywhere but a Button `action`, and any `openUrl` whose url
    is not `https:`, `http:`, `mailto:`, `tel:` or a `/` path. Links open as plain `_blank` + `noopener,noreferrer`
    from a click only, like the Markdown links elsewhere.
  - Media follows the mail viewer's picture rule (`media/media-policy.ts`): embedded raster `data:` images
    and same-site paths load at once, SVG never, remote `https` media waits behind a placeholder naming the host
    until the reader presses "Show media" for that surface. Always `no-referrer`, lazy, no autoplay.
  - Lists: `children: {path, componentId}` is capped at `MAX_TEMPLATE_ITEMS`; limits of 128 components,
    depth 16 and 64 KiB stay.
  - Still refused: `obscured` text fields, calls routed to the agent, more than one surface, non-ASCII ids, `theme`.
  - The UI repairs nothing: a payload that breaks a rule is reported to the agent as is. The backend
    validator is the gate that gives the agent the same repair messages before the user sees a form, and
    it also requires a form's Button to name the values it sends (`context`, or `sendDataModel`).
- **Data back to the agent follows the spec.** A button press returns `{action, metadata?}`; the whole data
  model travels only as `metadata.a2uiRendererDataModel` when `createSurface.sendDataModel` is true, otherwise as
  the action's `context`. Renderer capabilities are not sent: a SEMOSS tool call has no client-to-agent
  metadata channel, so the agent learns the catalog from the backend prompt, the `a2ui` skill and the
  `instructions` in the exported catalog.
- **Spec parity is tested.** `catalog.upstream.json` is a hand-refreshed copy of the published basic catalog;
  `catalog-spec.test.ts` lists every deliberate difference (extensions such as `gap`, `h1`..`h5`, `min`/`max`).
- **Keep `@checks` on every narrowed input schema** (`pick` drops it unless named). A failing check
  disables the `Button`; messages show once the field is touched.
- Components wrap `@semoss/ui` and add no look of their own; a missing look is fixed in `libs/ui`.
  Copy goes through the `a2ui` i18n namespace; messages sent *to the agent* stay English.
- **Import `z` from `zod/v3`, never `zod`.** The SDK's schemas are Zod 3, and the repo also holds Zod 4 for other
  packages; Vite's dev server serves one pre-bundled copy per bare id, so `zod` can resolve to Zod 4 and mixing it
  with an SDK schema throws (`keyValidator._parse is not a function`). Node and production builds do not show it.
- `createA2uiProcessor` and the hook own SDK subscriptions: build in an effect, dispose on cleanup.

## Validation

```bash
pnpm --filter @semoss/a2ui test
pnpm --filter @semoss/a2ui type-check
pnpm --filter @semoss/a2ui export:catalog   # after a schema change; commit catalog.allowlist.json
pnpm check
```
