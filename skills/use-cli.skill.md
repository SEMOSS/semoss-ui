---
name: use-cli
description: "Use the SEMOSS CLI (smss) to check login, find project or engine IDs, link an existing app, initialize a new app, preview a deployment, or publish an approved change."
---

# Use the SEMOSS CLI

## When to Use

Use the CLI for app development against a SEMOSS server. Prefer a read-only lookup over
guessing project or engine IDs. Stop once the requested task is complete: linking an app
does not imply permission to deploy it.

## Read First

- [CLI package guide](../packages/cli/AGENTS.md) for build requirements and boundaries.
- [Command router](../packages/cli/src/cli.tsx) for flags supported by this checkout.
- [Developer guide](../packages/cli/PLAN.md#developer-guide) for login and CI examples.

## Steps

### 1. Run the checkout, not a global installation

From the monorepo root, build once if the bundle is missing or stale:
`pnpm --filter '@semoss/cli...' -r run build`. Resolve the launcher **before** changing
directories. On Windows, bare `smss` can resolve to the Windows system executable.

```powershell
$cli = (Resolve-Path .\packages\cli\bin\run.js).Path
node "$cli" --help
```

```bash
cli="$PWD/packages/cli/bin/run.js"
node "$cli" --help
```

Keep the same shell or use the absolute launcher path in subsequent calls. Replace `dev`
below with the intended profile. Omit `--profile` only when the default is intended.

### 2. Check identity and find resources

Run `node "$cli" whoami --profile dev`. Check the server and account, not just the exit
code. The complete `SEMOSS_MODULE`, `SEMOSS_ACCESS_KEY`, `SEMOSS_SECRET_KEY` environment
set overrides saved profiles. Check presence only; never print credentials or read profile files.

If authentication is needed, have the user run **one** of these in an interactive terminal
with their own server URL. Use HTTPS except for local development. Never ask for passwords,
keys, or cookies in chat, command arguments, project files, or logs.

- Access keys: `node "$cli" login --server https://example.org/Monolith --profile dev`
- Native SEMOSS on Windows or macOS:
  `node "$cli" login --native --persist --server https://example.org/Monolith --profile dev`.
  Without `--persist` this checks login and immediately signs out. Repeat login after expiry.
  Use separate profiles for native and key-based authentication.

Run `node "$cli" projects --profile dev` to confirm access and match the intended project ID.
For engine IDs, substitute `models`, `databases`, `storage`, or `vectors`. Results are limited;
if the name is ambiguous or absent, confirm the ID rather than creating a duplicate.

### 3. Choose the working directory and action

Work in the local app root, not the monorepo root or SEMOSS-managed server storage.
Inspect any existing `smss.json` first. For a custom config, use the same relative
`--config` path on `link`, `init`, and `deploy`; it does not change the working directory.

- **Existing app:** Reuse a matching configuration. Otherwise, from the local source folder,
  run `node "$cli" link PROJECT_ID --profile dev` with the verified ID. This writes config
  only. There is no `sync` command; `link` neither downloads nor merges files. Do not use
  `--force` to replace an existing link without approval.
- **New app:** Only when creation is requested, enter a new empty directory and run
  `node "$cli" init --name "My App" --profile dev`. Optionally pass `--template TEMPLATE_ID`.
  This creates a server app and downloads assets into the current directory. Files can be
  overwritten even without a prompt. If initialization fails, check `projects` before retrying.

### 4. Preview before publishing

Check the target in `smss.json` and whether `SEMOSS_APP` overrides it. Inspect `deploy.ignore`
and the local files, including dotfiles and nested dependencies. The [packager](../packages/cli/src/commands/Deploy.tsx)
does not use `.gitignore`. Exclude secrets and unrelated files before packaging.

Run `node "$cli" deploy --dry-run --profile dev` from the trusted app root. It contacts
the server, can run the local client build, and packages files but skips clearing and uploading.
It reports the target, file count, and size, not a file manifest.

**A real deployment clears existing server assets before uploading.** Confirm the exact
server and app ID, explicit approval to replace assets, and backups of local and server-only
changes. Only then run `node "$cli" deploy --profile dev` with the same config and directory.

## Checklist

- [ ] Identity, server, app root, and effective target match the request.
- [ ] No credentials appear in output shared with the user or in the upload.
- [ ] No unexpected overwrites, account changes, or deployments.

## Verify

Check command output for errors even on exit code zero. After `link` or `init`, compare the
saved app ID with the intended project; after `init`, check the downloaded files. After a
real deployment, verify the requested change in the running app. Report what was actually
verified, distinguishing a preview from a publish. For a disposable test profile, sign out
with `node "$cli" logout --profile dev` when requested; avoid `--all`.
