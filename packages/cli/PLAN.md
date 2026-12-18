# SEMOSS CLI — Rewrite Plan

Ground-up rewrite of `@semoss/cli` using Ink (React for CLIs). Drops oclif, adds browser-based auth, removes `.env` as a default, and targets a Canva-style developer experience.

---

## Developer Guide

### Installation

```bash
npm install -g @semoss/cli
```

Or run without installing:

```bash
npx @semoss/cli <command>
```

### Quick Start

```bash
# 1. Log in to your SEMOSS server
smss login --server https://your-semoss-server.com

# 2. Create a new app (run from your project directory)
smss init --name "My App"

# 3. Deploy your app
smss deploy
```

That's it. `smss init` creates `smss.json` in your project root. Every `smss deploy` after that reads it automatically.

### Commands

#### `smss login`

By default, prompts for an access key and secret key and saves the validated profile under `~/.semoss/`.

For a one-time **native SEMOSS** login check, run `smss login --native --server http://localhost:9090/Monolith` (use HTTPS for remote servers). Enter your username and password at the prompts. The CLI checks the signed-in account and signs out without saving credentials or changing profiles. This experimental check does not authenticate later commands or support LDAP, SSO, or OTP.

On Windows or macOS, add `--persist` to keep the native session instead of signing out. Windows uses current-user DPAPI. macOS stores the session in Keychain under `org.semoss.cli.native` and saves only a marker in the CLI profile. The password is never saved. Use a separate profile from your access keys. As with key profiles, CI credentials in the environment take precedence.

```powershell
$cli = (Resolve-Path .\packages\cli\bin\run.js).Path
node $cli login --native --persist --server http://localhost:9090/Monolith --profile native-test
node $cli whoami --profile native-test
node $cli projects --profile native-test
node $cli logout --profile native-test
```

For a macOS smoke test, run from the repository root with Node 26 and pnpm 12.18. The automated test uses a local mock server and a temporary profile. Allow Keychain access when prompted during the test. Then use your own SEMOSS server for the interactive commands:

```bash
pnpm --filter '@semoss/cli...' -r run build
node --test packages/cli/tests/native.test.ts packages/cli/tests/persistence.test.ts
node packages/cli/bin/run.js login --native --persist --server http://localhost:9090/Monolith --profile mac-test
# Open a new terminal at the repository root. These should not ask for a SEMOSS password.
node packages/cli/bin/run.js whoami --profile mac-test
node packages/cli/bin/run.js projects --profile mac-test
node packages/cli/bin/run.js logout --profile mac-test
# Expect "Not logged in" after logout.
node packages/cli/bin/run.js whoami --profile mac-test
```

Use HTTPS for remote servers. Repeat login when the server session expires. Logout attempts to end the server session and remove local storage even when the server is unreachable. If Keychain deletion fails, grant access and retry logout. The macOS tool limits each input line to 4096 bytes; oversized sessions fail rather than falling back to plaintext.

```bash
smss login --server https://your-semoss-server.com

# Named profile (useful if you work against multiple servers)
smss login --server https://staging.semoss.com --profile staging

# Native login check using the local branch in PowerShell
node .\packages\cli\bin\run.js login --native --server http://localhost:9090/Monolith
```

#### `smss logout`

Removes the local profile. For native sessions, also requests server sign-out. Access keys are not revoked.

```bash
smss logout

# Log out of a specific profile
smss logout --profile staging

# Log out of all profiles
smss logout --all
```

#### `smss whoami`

Shows your current server, username, and active profile. Run this to verify which account is active before deploying.

```bash
smss whoami
```

#### `smss init`

Creates a new app on the SEMOSS server and writes `smss.json` to your project root.

```bash
# Interactive — prompts for a name if not provided
smss init

# Non-interactive
smss init --name "My App"

# With a starter template (pass the template UUID)
smss init --name "My App" --template 526eb3fa-783b-49d0-bafd-2c02481e4be6
```

`smss.json` is safe to commit — it contains only the app name and ID, no secrets.

#### `smss deploy`

Zips your current directory and deploys it to the app defined in `smss.json`.

```bash
smss deploy

# Preview what would be sent without actually deploying
smss deploy --dry-run
```

Files excluded by default: `node_modules/`, `.git/`, `dist/`, and `*.local` files. Add more in `smss.json` under `deploy.ignore`.

### Auth in CI/CD

For automated pipelines (GitHub Actions, GitLab CI, Jenkins), set environment variables instead of running `smss login`. The CLI detects these and skips the browser flow entirely.

```bash
SEMOSS_MODULE=https://your-semoss-server.com \
SEMOSS_ACCESS_KEY=your-access-key \
SEMOSS_SECRET_KEY=your-secret-key \
SEMOSS_APP=your-app-id \
smss deploy
```

Store these as secrets in your CI provider — never check them into source control.

### Multiple Servers (Profiles)

```bash
# Log in to two different servers under named profiles
smss login --server https://prod.semoss.com --profile prod
smss login --server https://dev.semoss.com --profile dev

# Deploy using a specific profile
smss deploy --profile dev
```

### Local Development (Working on the CLI itself)

```bash
# From the monorepo root
pnpm install

# Build the CLI package
pnpm --filter @semoss/cli build

# Run a command locally without installing globally
node packages/cli/bin/run.js login
node packages/cli/bin/run.js deploy --dry-run
```

---

## Goals

- Drop oclif — it was the vulnerability surface (dep chain flagged, removed in commit `3a2c3d350`)
- Use [Ink](https://github.com/vadimdemedes/ink) for interactive, React-driven terminal UX — matches the team's React skills
- Auth via browser login — credentials stored in `~/.semoss/`, never in `.env`
- `.env` supported only for CI/CD (env vars passed directly, never a file you check in)
- Guided prompts for every command — nothing silently fails with a cryptic error
- Canva-style flow: `smss login` → `smss init` → `smss deploy`
- HCO / bumed app templates baked into `smss init` from day one

## Commands

**`smss login`**

- Opens a browser to the SEMOSS server's auth page
- On approval, stores an encrypted token in `~/.semoss/credentials`
- `--profile <name>` for multiple server instances
- `--mode auto|callback|manual` — `auto` is default; use `manual` in SSH/container environments where a browser can't open
- `--server <url>` to point at a specific SEMOSS instance

**`smss logout`**

- Revokes token server-side, deletes it locally
- `--all` to log out every profile

**`smss whoami`**

- Prints current server URL, username, and active profile
- Useful for CI debugging and verifying which account is active

**`smss init`**

- Interactive: prompts for app name if `--name` not passed
- `--template <uuid>` to scaffold from an existing app template; uses `CreateAppFromTemplate` pixel
- Without `--template`, calls `CreateProject` with `projectType=["CODE"]`
- Writes `smss.json` with app ID and name — no secrets
- Animated task list via Ink + ink-spinner

**`smss deploy`**

- Zips current directory (excludes `node_modules`, `.git`, `*.local`, `dist` by default)
- Pipeline: `DeleteAppAssets` → upload zip → unzip server-side → `ReloadInsightClasses` → `PublishProject`
- Progress shown inline — step names, file count, upload size
- `--dry-run` to preview what would be zipped and sent without deploying

## Auth & Credential Storage

- `~/.semoss/credentials` — default profile token (encrypted at rest)
- `~/.semoss/profiles/<name>.json` — named profiles for multiple server instances
- Selection precedence: `--profile` flag → `SEMOSS_PROFILE` env var → `smss profile switch` choice → default

**CI/CD (headless auth — no browser, no `.env` file):**

| Env Var | Purpose |
| --- | --- |
| `SEMOSS_MODULE` | Server URL |
| `SEMOSS_ACCESS_KEY` | Access key |
| `SEMOSS_SECRET_KEY` | Secret key |
| `SEMOSS_APP` | App ID (deploy only) |
| `SEMOSS_PROFILE` | Profile name to use |

When any of the CI env vars are set, the CLI skips interactive login entirely. Never reads or writes a `.env` file by default.

## Project Config (smss.json)

Only non-secret values. Safe to commit to git.

```json
{
  "name": "My App",
  "app": "<app-id>",
  "deploy": {
    "ignore": ["node_modules/**", "dist/**", "*.local"]
  }
}
```

Created by `smss init`. The `app` field is the only link between a local project and a server app. Secrets always stay in `~/.semoss/` or CI env vars.

## CI/CD — GitHub Actions Example

Store `SEMOSS_MODULE`, `SEMOSS_ACCESS_KEY`, `SEMOSS_SECRET_KEY`, and `SEMOSS_APP` as GitHub Actions secrets. No `.env` file needed.

```yaml
name: Deploy to SEMOSS
on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 26
      - run: npm install -g @semoss/cli
      - run: smss deploy
        env:
          SEMOSS_MODULE: ${{ secrets.SEMOSS_MODULE }}
          SEMOSS_ACCESS_KEY: ${{ secrets.SEMOSS_ACCESS_KEY }}
          SEMOSS_SECRET_KEY: ${{ secrets.SEMOSS_SECRET_KEY }}
          SEMOSS_APP: ${{ secrets.SEMOSS_APP }}
```

The same pattern works for any CI system (GitLab CI, Bitbucket Pipelines, Jenkins) — just set the four env vars.

## Tech Stack

| Package | Role |
| --- | --- |
| `ink@8` | React for interactive CLI UX |
| `react@19` | Matches workspace version |
| `@semoss/sdk@latest` | Auth and pixel runner |
| `adm-zip` | Zip current directory for deploy |
| `glob` | File collection (respects ignore patterns) |
| `ink-spinner` | Step animations in task list |
| `minimist` | Lightweight arg parsing — replaces oclif |

Node >=26, ESM — matches the monorepo's workspace requirements. No oclif.

## Package Structure

```
packages/cli/
├── src/
│   ├── cli.tsx              # entry — parse argv, route to command
│   ├── commands/
│   │   ├── Login.tsx        # browser auth flow
│   │   ├── Logout.tsx
│   │   ├── Whoami.tsx
│   │   ├── Init.tsx         # create app + write smss.json
│   │   └── Deploy.tsx       # zip + push + publish
│   ├── components/
│   │   ├── TaskList.tsx     # reusable step runner with pass/fail states
│   │   └── AuthPrompt.tsx   # guided setup when not logged in
│   ├── auth/
│   │   └── store.ts         # read/write ~/.semoss/credentials
│   └── config.ts            # read/write smss.json
├── bin/
│   └── run.js               # ESM shim
├── package.json
└── tsconfig.json
```

## Build Tasks

- [x] Delete `packages/cli/dist/` and `packages/cli/node_modules/` — stale compiled output, not from source
- [x] Scaffold `package.json`, `tsconfig.json`, `bin/run.js`
- [x] Wire into `pnpm-workspace.yaml` and `turbo.json`
- [x] Implement `auth/store.ts` — credential read/write to `~/.semoss/`
- [x] Implement `smss login` with credential prompts + SDK validation
- [x] Implement `smss logout` and `smss whoami`
- [x] Build shared `TaskList.tsx`, `TextInput.tsx`, and `AuthPrompt.tsx` Ink components
- [x] Implement `smss init` with Ink task list + `--template` flag for HCO/bumed
- [x] Implement `smss deploy` with Ink progress (zip → delete → upload → publish)
- [x] Add `--dry-run` to `smss deploy`
- [x] Build succeeds (`pnpm --filter @semoss/cli build`) — `smss --version` and `smss --help` work
- [ ] Team testing: validate `smss login` / `smss init` / `smss deploy` against a real server
- [ ] Publish as `@semoss/cli@1.0.0-beta.16`

## Open Questions for the Team

- **HCO / bumed templates** — what does `smss init --template hco` scaffold? Just a folder structure, or also a `smss.json` pre-filled with server-specific defaults?
- **`smss deploy --watch`** — re-deploy on file change (useful during active development)?
- **Other commands** the team wants: `smss logs`, `smss open` (open the app URL in a browser), `smss list` (list your apps on the server)?
- **Profile management** — worth adding `smss profile list` / `smss profile switch` now, or save for a follow-up?
- **App types beyond HCO/bumed** — are there other internal app patterns that should get a `--template`?
- **Publish cadence** — publish a `beta` tag first for team testing before promoting to `latest`?
