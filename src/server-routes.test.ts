import assert from "node:assert/strict";
import type { Request } from "express";
import { isLoopbackRequestIp, oauthEndpointUrl, routePath, trustedProxyAuthMatches, urlPath } from "./server.js";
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

const tunneledConfig = {
  publicBaseUrl: "https://api.openai.com/v1/tunnel/tunnel_123",
  basePath: "/xxk_gpt",
} as ServerConfig;

assert.equal(
  oauthEndpointUrl(tunneledConfig, "/authorize"),
  "https://api.openai.com/v1/tunnel/tunnel_123/xxk_gpt/authorize",
);

assert.equal(isLoopbackRequestIp("127.0.0.1"), true);
assert.equal(isLoopbackRequestIp("127.12.34.56"), true);
assert.equal(isLoopbackRequestIp("::1"), true);
assert.equal(isLoopbackRequestIp("::ffff:127.0.0.1"), true);
assert.equal(isLoopbackRequestIp("10.1.14.185"), false);
assert.equal(isLoopbackRequestIp(undefined), false);

const trustedProxyConfig = {
  trustedProxyAuth: {
    headerName: "x-devspace-tunnel-secret",
    headerValue: "trusted-proxy-secret-long-enough",
  },
  logging: {
    trustProxy: false,
  },
} as ServerConfig;

function requestWithSecret(secret: string | undefined, ip: string): Request {
  return {
    ip,
    socket: { remoteAddress: ip },
    header(name: string) {
      return name.toLowerCase() === "x-devspace-tunnel-secret" ? secret : undefined;
    },
  } as Request;
}

assert.equal(
  trustedProxyAuthMatches(
    trustedProxyConfig,
    requestWithSecret("trusted-proxy-secret-long-enough", "127.0.0.1"),
  ),
  true,
);
assert.equal(
  trustedProxyAuthMatches(
    trustedProxyConfig,
    requestWithSecret("wrong-secret-long-enough", "127.0.0.1"),
  ),
  false,
);
assert.equal(
  trustedProxyAuthMatches(
    trustedProxyConfig,
    requestWithSecret("trusted-proxy-secret-long-enough", "10.1.14.185"),
  ),
  false,
);
