import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseServeArgs } from "./cli.js";

const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
  version: string;
};

for (const flag of ["-v", "--version"]) {
  const output = execFileSync("node", ["--import", "tsx", "src/cli.ts", flag], {
    encoding: "utf8",
    env: { ...process.env, DEVSPACE_CONFIG_DIR: mkdtempSync(join(tmpdir(), "devspace-cli-version-test-")) },
  }).trim();

  assert.equal(output, packageJson.version);
}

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
