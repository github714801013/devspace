import assert from "node:assert/strict";
import { oauthEndpointUrl, routePath, urlPath } from "./server.js";
import type { ServerConfig } from "./config.js";

assert.equal(routePath("", "/mcp"), "/mcp");
assert.equal(routePath("/xxk_gpt", "/mcp"), "/xxk_gpt/mcp");
assert.equal(
  routePath("/xxk_gpt", "/.well-known/oauth-authorization-server"),
  "/xxk_gpt/.well-known/oauth-authorization-server",
);
assert.equal(urlPath("", "/mcp"), "/mcp");
assert.equal(urlPath("/xxk_gpt", "/mcp"), "/xxk_gpt/mcp");

const basePathConfig = {
  publicBaseUrl: "https://devnps.9ji.com",
  basePath: "/xxk_gpt",
} as ServerConfig;

assert.equal(
  oauthEndpointUrl(basePathConfig, "/authorize"),
  "https://devnps.9ji.com/xxk_gpt/authorize",
);
assert.equal(
  oauthEndpointUrl(basePathConfig, "/token"),
  "https://devnps.9ji.com/xxk_gpt/token",
);
assert.equal(
  oauthEndpointUrl(basePathConfig, "/register"),
  "https://devnps.9ji.com/xxk_gpt/register",
);
