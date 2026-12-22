# AGENTS.md - @semoss/cli

> **Inherits from:** [root AGENTS.md](../../AGENTS.md): non-negotiables, task skills, and [standards](../../docs/README.md#standards).

## Purpose

`smss` — the SEMOSS developer CLI. Lets teams authenticate, scaffold, and deploy apps to a SEMOSS
server from the terminal with a guided, Ink-based (React for CLIs) UX.

For app development, follow [use-cli](../../skills/use-cli.skill.md).
See the [developer guide](./PLAN.md#developer-guide) for usage and CI/CD examples.

## Architecture

| Layer | Location | Responsibility |
|---|---|---|
| Entry | `src/cli.tsx` | Arg parsing (minimist), command routing |
| Commands | `src/commands/` | One Ink component per command |
| Components | `src/components/` | Reusable Ink UI: `TaskList`, `TextInput`, `AuthPrompt` |
| Auth | `src/auth/store.ts` | Read/write `~/.semoss/credentials.json` and profiles |
| Config | `src/config.ts` | Read/write `smss.json` in the project directory |

**Command components** are thin Ink components. They handle only phase state and hand real work to
`TaskList`. Business logic (SDK calls, file I/O) lives in the `run` functions inside `useMemo`
task arrays — not in render, not in JSX.

**`TaskList`** runs tasks sequentially, passing a shared `ctx` object so tasks can hand data
forward (e.g. the zip buffer from "zip" to "upload"). Each task receives and mutates `ctx`.

## Boundaries

- **Backend calls go through `@semoss/sdk`** (`Insight`, `Env`, `upload`). No raw `fetch`.
- **Credentials never go in `.env` or the project directory.** They live in `~/.semoss/` (mode
  `0o600`). CI/CD uses `SEMOSS_MODULE` / `SEMOSS_ACCESS_KEY` / `SEMOSS_SECRET_KEY` / `SEMOSS_APP`
  env vars — set as secrets in the pipeline, never in a file that could be committed.
- **React 18, not 19.** `ink` uses `react-reconciler@0.29.x`, which is incompatible with React 19
  (`ReactCurrentOwner` was removed). Keep `"react": "^18.3.1"` in `package.json`.
- **`smss.json` is commit-safe.** It contains the app name, server-side app ID, and optional deployment exclusions — no keys.
- **No new external CLI frameworks.** No oclif, no commander, no yargs — minimist only.

## Build

The CLI uses `tsup` (not `tsc` directly) to produce an ESM bundle under `dist/`.

```bash
# Build the CLI and its workspace dependencies
pnpm --filter '@semoss/cli...' -r run build

# Watch mode during development
pnpm --filter @semoss/cli dev

# Run a command locally without installing globally
node packages/cli/bin/run.js --help
```

`bin/run.js` is the installed binary shim — it does `import('../dist/cli.js')` and nothing else.

## Adding a Command

1. Create `src/commands/MyCommand.tsx` — export a single Ink component `MyCommand`.
2. Add a `case 'mycommand':` block in `src/cli.tsx` with a dynamic import and `render()` call.
3. Add the command to `printHelp()` in `src/cli.tsx`.
4. For authenticated commands, resolve credentials and call `authenticate(creds, profile)`
   before initializing an `Insight`, as in [Resources.tsx](./src/commands/Resources.tsx).

## Validation

```bash
pnpm --filter '@semoss/cli...' -r run build
node packages/cli/bin/run.js --version
node packages/cli/bin/run.js --help
```
