# DevSpace Base Path Raw Requirements

Last Updated: 2026-07-01

## Original User Requests

- User asked to install and configure DevSpace from `https://github.com/Waishnav/devspace`.
- User confirmed default local setup: global install, port `7676`, allowed root `D:\workplace`.
- User asked to bind DevSpace to `0.0.0.0`.
- User opened NPS admin page `https://npsadmin.dev.9ji.com/index/edithost?id=148` and asked how to avoid the generic `/mcp` path because it may conflict.
- Current NPS host form observed in Chrome:
  - remark: `xxk_gptmcp`
  - host: `devnps.9ji.com`
  - URL route: `/mcp`
  - target: `10.1.14.185:7676`
- User asked to check NPS open-source docs/source to see whether NPS can rewrite paths.
- NPS source investigation found `location` only performs prefix matching and does not rewrite `r.URL.Path`.
- User then requested: "直接拉源码来改，支持改mcp路径".
- After options were presented, user selected option `2`.
- User later clarified the source project must be placed under `D:\workplace\typescript`.
- User explicitly requested using `dev-spec-gen` for development.
- User clarified the base path can be specified through environment variables or startup arguments.
- User confirmed precedence and syntax:
  - `devspace serve --base-path /xxk_gpt`
  - precedence: `--base-path` > `DEVSPACE_BASE_PATH` > `config.json basePath` > empty path.
- User provided the final base path value: `/xxk_gpt`.

## Confirmed Design Choice

Implement a unified base path in DevSpace.

Expected external URL shape:

```text
https://devnps.9ji.com/xxk_gpt/mcp
```

Expected NPS configuration:

```text
Host: devnps.9ji.com
URL route: /xxk_gpt
Target: 10.1.14.185:7676
```

DevSpace must expose the complete MCP/OAuth surface under the configured base path, including:

- `/xxk_gpt/mcp`
- `/xxk_gpt/.well-known/oauth-authorization-server`
- `/xxk_gpt/.well-known/oauth-protected-resource/xxk_gpt/mcp`
- `/xxk_gpt/mcp-app-assets`
- `/xxk_gpt/healthz`

## Constraints

- Keep upstream-friendly changes small.
- Work in `D:\workplace\typescript\devspace`.
- Support both `DEVSPACE_BASE_PATH` and `--base-path`, with the CLI argument taking precedence.
- Do not rely on NPS path rewrite because NPS open-source code does not support it.
- Preserve default behavior when no base path is configured.
- Use Node/TypeScript tests first.
- Do not commit or push unless explicitly requested.

## Not Applicable

- Java/Spring local controller testing is not applicable; this is a Node/TypeScript project.
- Database or SQL changes are not applicable.
- Frontend consumer documentation is not required; this changes server routing/configuration and docs, not an application UI contract.
