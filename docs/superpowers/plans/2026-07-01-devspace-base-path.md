# DevSpace Base Path Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a configurable DevSpace base path so all MCP/OAuth routes can live under a unique prefix such as `/xxk_gpt`.

**Architecture:** Add `basePath` to persisted/environment config, normalize it once in `loadConfig`, and derive server routes/URLs from helper functions. Keep default behavior unchanged with an empty base path. Route mounting uses Express path prefixes instead of relying on NPS rewrite.

**Tech Stack:** Node.js, TypeScript, Express, `tsx` tests, npm scripts.

---

## Local Enhancement Checklist

- [x] Technical stack identified from `package.json`: Node/TypeScript, Express server, `tsx` test runner.
- [x] Raw requirements archived at `docs/superpowers/specs/2026-07-01-devspace-base-path-raw-requirements.md`.
- [x] Architecture mode confirmed: configuration-driven base path, no NPS rewrite, minimal upstream diff.
- [x] User directory constraint applied: source checkout is under `D:\workplace\typescript\devspace`.
- [x] Startup override requirement confirmed: `--base-path` overrides `DEVSPACE_BASE_PATH`, which overrides persisted `basePath`.
- [x] Final requested base path recorded: `/xxk_gpt`.
- [x] `dev-spec-gen` workflow guardrails, integration specs, general specs, testing specs, backend specs, and upstream fork specs loaded.
- [x] API/DB/SQL impact reviewed: no DB/SQL change; HTTP route surface changes are documented and tested.
- [ ] README/docs synchronized for `DEVSPACE_BASE_PATH`.
- [ ] TDD red test observed before implementation.
- [ ] Exact modified files reviewed before validation.
- [ ] Tests/build executed with physical evidence.
- [ ] Git diff audited for upstream-friendly minimal changes and no generated artifacts.

### Task 1: Config Base Path

**Files:**
- Modify: `src/config.ts`
- Modify: `src/config.test.ts`

- [ ] **Step 1: Write failing config tests**

Add assertions to `src/config.test.ts`:

```ts
assert.equal(loadConfig(baseEnv).basePath, "");
assert.equal(
  loadConfig({ ...baseEnv, DEVSPACE_BASE_PATH: "/xxk_gpt/" }).basePath,
  "/xxk_gpt",
);
assert.equal(
  loadConfig({
    ...baseEnv,
    DEVSPACE_CONFIG_DIR: configDir,
    DEVSPACE_BASE_PATH: "",
  }).basePath,
  "",
);
assert.throws(
  () => loadConfig({ ...baseEnv, DEVSPACE_BASE_PATH: "xxk_gptmcp" }),
  /DEVSPACE_BASE_PATH must start with \//,
);
assert.throws(
  () => loadConfig({ ...baseEnv, DEVSPACE_BASE_PATH: "/xxk gptmcp" }),
  /Invalid DEVSPACE_BASE_PATH/,
);
```

- [ ] **Step 2: Run config test and confirm RED**

Run:

```powershell
rtk npx tsx src/config.test.ts
```

Expected: failure because `basePath` is not defined.

- [ ] **Step 3: Implement config parsing**

In `src/config.ts`:

```ts
export interface DevspaceConfig {
  host: string;
  port: number;
  oauth: OAuthConfig;
  allowedRoots: string[];
  allowedHosts: string[];
  publicBaseUrl: string;
  basePath: string;
  toolMode: ToolMode;
  toolNaming: ToolNaming;
  widgets: WidgetMode;
  stateDir: string;
  worktreeRoot: string;
  skillsEnabled: boolean;
  skillPaths: string[];
  agentDir: string;
  logging: LoggingConfig;
}

function parseBasePath(value: string | undefined): string {
  const raw = value?.trim();
  if (!raw) return "";
  if (!raw.startsWith("/")) {
    throw new Error("DEVSPACE_BASE_PATH must start with /.");
  }
  const parsed = new URL(raw, "http://devspace.local");
  if (parsed.search || parsed.hash || parsed.pathname !== raw.replace(/\/+$/, "")) {
    throw new Error(`Invalid DEVSPACE_BASE_PATH: ${value}`);
  }
  if (parsed.pathname === "/") return "";
  return parsed.pathname.replace(/\/+$/, "");
}
```

Add to `loadConfig`:

```ts
basePath: parseBasePath(env.DEVSPACE_BASE_PATH ?? files.config.basePath),
```

- [ ] **Step 4: Run config test and confirm GREEN**

Run:

```powershell
rtk npx tsx src/config.test.ts
```

Expected: pass.

### Task 2: Server Route Helpers

**Files:**
- Modify: `src/server.ts`
- Test: reuse existing test runner after adding targeted config tests; server behavior will be verified through local HTTP smoke after build.

- [ ] **Step 1: Add route helper expectations before implementation**

Before server implementation, add small exported helper tests if existing server tests are absent. Create `src/server-routes.test.ts`:

```ts
import assert from "node:assert/strict";
import { routePath, urlPath } from "./server.js";

assert.equal(routePath("", "/mcp"), "/mcp");
assert.equal(routePath("/xxk_gpt", "/mcp"), "/xxk_gpt/mcp");
assert.equal(routePath("/xxk_gpt", "/.well-known/oauth-authorization-server"), "/xxk_gpt/.well-known/oauth-authorization-server");
assert.equal(urlPath("", "/mcp"), "/mcp");
assert.equal(urlPath("/xxk_gpt", "/mcp"), "/xxk_gpt/mcp");
```

Update `package.json` test script to include `tsx src/server-routes.test.ts`.

- [ ] **Step 2: Run server route test and confirm RED**

Run:

```powershell
rtk npx tsx src/server-routes.test.ts
```

Expected: import failure because helpers do not exist.

- [ ] **Step 3: Implement route helpers and route usage**

In `src/server.ts`, add:

```ts
export function routePath(basePath: string, path: string): string {
  return `${basePath}${path}`;
}

export function urlPath(basePath: string, path: string): string {
  return routePath(basePath, path);
}
```

Use helpers for:

- `new URL(urlPath(config.basePath, "/mcp"), config.publicBaseUrl)`
- asset URL base path
- request log asset prefix
- `app.options(routePath(config.basePath, "/mcp-app-assets/{*asset}"), ...)`
- `app.use(routePath(config.basePath, "/mcp-app-assets"), ...)`
- `app.get(routePath(config.basePath, "/healthz"), ...)`
- `app.all(routePath(config.basePath, "/mcp"), ...)`
- listening log line

Mount OAuth router under the base path:

```ts
app.use(
  config.basePath || "/",
  mcpAuthRouter({
    provider: oauthProvider,
    issuerUrl: new URL(config.publicBaseUrl),
    baseUrl: new URL(config.publicBaseUrl),
    resourceServerUrl,
    scopesSupported: config.oauth.scopes,
    resourceName: "DevSpace",
  }),
);
```

- [ ] **Step 4: Run server route test and confirm GREEN**

Run:

```powershell
rtk npx tsx src/server-routes.test.ts
```

Expected: pass.

### Task 3: CLI And Documentation

**Files:**
- Modify: `src/cli.ts`
- Modify: `src/cli.test.ts`
- Modify: `docs/setup.md`
- Modify: `docs/configuration.md`
- Modify: `docs/gotchas.md`
- Modify: `README.md`

- [ ] **Step 1: Write failing CLI argument test**

Add a test in `src/cli.test.ts` for argument parsing:

```ts
assert.deepEqual(parseServeArgs(["--base-path", "/xxk_gpt"]), {
  basePath: "/xxk_gpt",
});
assert.deepEqual(parseServeArgs(["--base-path=/xxk_gpt"]), {
  basePath: "/xxk_gpt",
});
assert.deepEqual(parseServeArgs([]), {});
assert.throws(
  () => parseServeArgs(["--base-path"]),
  /Missing --base-path value/,
);
```

- [ ] **Step 2: Run CLI test and confirm RED**

Run:

```powershell
rtk npx tsx src/cli.test.ts
```

Expected: failure because `parseServeArgs` is not exported or not implemented.

- [ ] **Step 3: Implement startup argument override**

In `src/cli.ts`, parse `serve` args and call `loadConfig` with `DEVSPACE_BASE_PATH` overridden:

```ts
export function parseServeArgs(args: string[]): { basePath?: string } {
  const parsed: { basePath?: string } = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--base-path") {
      const value = args[index + 1];
      if (!value) throw new Error("Missing --base-path value.");
      parsed.basePath = value;
      index += 1;
      continue;
    }
    if (arg.startsWith("--base-path=")) {
      parsed.basePath = arg.slice("--base-path=".length);
      continue;
    }
    throw new Error(`Unknown serve option: ${arg}`);
  }
  return parsed;
}
```

- [ ] **Step 4: Update CLI output paths**

Replace hard-coded `/mcp` output with helper-like formatting:

```ts
function joinBasePath(basePath: string | undefined, path: string): string {
  const normalized = basePath?.replace(/\/+$/, "") ?? "";
  return `${normalized}${path}`;
}
```

Use it for local and public MCP URL display.

- [ ] **Step 5: Document `DEVSPACE_BASE_PATH` and `--base-path`**

Add docs stating:

```text
DEVSPACE_BASE_PATH=/xxk_gpt
```

Then MCP endpoint is:

```text
https://devnps.9ji.com/xxk_gpt/mcp
```

For NPS, set URL route to:

```text
/xxk_gpt
```

- [ ] **Step 3: Run full tests**

Run:

```powershell
rtk npm test
```

Expected: all tests pass.

### Task 4: Build And Local Runtime Verification

**Files:**
- Runtime config: `C:\Users\Administrator\.devspace\config.json`
- No repository source changes expected in this task unless tests reveal gaps.

- [ ] **Step 1: Build source**

Run:

```powershell
rtk npm install --include=dev
rtk npm run build
```

Expected: build succeeds and `dist/cli.js` exists.

- [ ] **Step 2: Run source DevSpace with base path**

Set config `basePath` to `/xxk_gpt`, keep `host` as `0.0.0.0`, and start:

```powershell
rtk node D:\workplace\devspace\dist\cli.js serve
```

Expected log:

```text
devspace listening on http://0.0.0.0:7676/xxk_gpt/mcp
```

- [ ] **Step 3: Verify HTTP endpoints**

Run:

```powershell
rtk powershell -NoProfile -Command "Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:7676/xxk_gpt/.well-known/oauth-authorization-server'"
rtk powershell -NoProfile -Command "Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:7676/xxk_gpt/.well-known/oauth-protected-resource/xxk_gpt/mcp'"
rtk powershell -NoProfile -Command "Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:7676/xxk_gpt/healthz'"
```

Expected: HTTP 200 for metadata and health endpoints.

### Task 5: Completion Audit

**Files:**
- Review all modified files with `git diff --name-only` and `git diff --stat`.

- [ ] **Step 1: Verify exact diff scope**

Run:

```powershell
rtk git diff --name-only
rtk git diff --stat
```

Expected modified files are limited to config/server/CLI/tests/docs/plan/spec.

- [ ] **Step 2: Final report**

Include:

- Modified files.
- Verification commands and results.
- NPS configuration values.
- DevSpace publicBaseUrl command.
- Core function call relationship.
- Mermaid v8 compatible sequence diagram.
- Risks and unverified items.
