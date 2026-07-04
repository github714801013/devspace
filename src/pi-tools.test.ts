import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFileTool, windowsBashPowerShellArgs, type ReadFileToolDetails } from "./pi-tools.js";

const root = await mkdtemp(join(tmpdir(), "devspace-pi-tools-test-"));

try {
  const file = join(root, "large.txt");
  await writeFile(
    file,
    Array.from({ length: 20 }, (_, index) => `line ${index + 1}`).join("\n") + "\n",
  );

  const range = await readFileTool(
    { path: file, offset: 8, limit: 4 },
    { cwd: root, root },
  );

  assert.equal(range.isError, undefined);
  assert.equal(range.content[0]?.type, "text");
  assert.equal(range.content[0]?.text, "line 8\nline 9\nline 10\nline 11\n");
  assert.deepEqual(range.details as ReadFileToolDetails, {
    startLine: 8,
    endLine: 11,
    lineCount: 4,
    truncated: true,
    nextOffset: 12,
  });

  const pastEnd = await readFileTool(
    { path: file, offset: 30, limit: 5 },
    { cwd: root, root },
  );

  assert.equal(pastEnd.isError, undefined);
  assert.equal(pastEnd.content[0]?.type, "text");
  assert.equal(pastEnd.content[0]?.text, "");
  assert.deepEqual(pastEnd.details as ReadFileToolDetails, {
    startLine: 30,
    endLine: 29,
    lineCount: 0,
    truncated: false,
  });
} finally {
  await rm(root, { recursive: true, force: true });
}

const windowsArgs = windowsBashPowerShellArgs("pwd", "D:\\workplace\\typescript\\wecom-agent");
assert.deepEqual(windowsArgs.slice(0, 4), [
  "-NoProfile",
  "-ExecutionPolicy",
  "Bypass",
  "-EncodedCommand",
]);
const encodedScript = windowsArgs[4];
assert.ok(encodedScript);
const script = Buffer.from(encodedScript, "base64").toString("utf16le");
assert.match(script, /Set-Location -LiteralPath \$cwd/);
assert.match(script, /Git\\bin\\bash\.exe/);
assert.match(script, /Git\\usr\\bin\\bash\.exe/);
assert.match(script, /\$_ -match '\\\\Git\\\\'/);
assert.match(script, /& \$bashPath -lc \$bashCommand/);
assert.doesNotMatch(script, /& bash -lc \$bashCommand/);
assert.doesNotMatch(script, /\/d\/D/);
