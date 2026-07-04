import assert from "node:assert/strict";
import { runtimeEnvironment, runtimeEnvironmentInstruction } from "./runtime-environment.js";

const windows = runtimeEnvironment("win32");
assert.equal(windows.label, "Windows");
assert.match(windows.pathStyle, /D:\\workplace/);
assert.match(windows.shellExecution, /PowerShell/);
assert.match(windows.shellExecution, /Git Bash/);
assert.match(windows.shellExecution, /bash -lc/);
assert.match(windows.guidance, /workingDirectory/);
assert.match(windows.guidance, /\/d\/D/);

const windowsInstruction = runtimeEnvironmentInstruction(windows);
assert.match(windowsInstruction, /Runtime environment: Windows/);
assert.match(windowsInstruction, /Do not generate Linux cd prefixes/);

const linux = runtimeEnvironment("linux");
assert.equal(linux.label, "Linux/Unix");
assert.match(linux.pathStyle, /POSIX/);
