import {
  execFile,
  type ExecFileException,
} from "node:child_process";
import { Buffer } from "node:buffer";
import { promisify } from "node:util";
import {
  createBashTool,
  createEditTool,
  createFindTool,
  createGrepTool,
  createLsTool,
  createReadTool,
  createWriteTool,
  type BashToolInput,
  type EditToolInput,
  type EditToolDetails,
  type FindToolInput,
  type GrepToolInput,
  type LsToolInput,
  type ReadToolInput,
  type WriteToolInput,
  type AgentToolResult,
} from "@earendil-works/pi-coding-agent";
import { readTextFileRange } from "./file-range-reader.js";
import { resolveAllowedPath } from "./roots.js";

const execFileAsync = promisify(execFile);

type McpContent = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };
export type ToolResponse<TDetails = unknown> = {
  content: McpContent[];
  details?: TDetails;
  isError?: boolean;
};

export interface ReadFileToolDetails {
  startLine: number;
  endLine: number;
  lineCount: number;
  truncated: boolean;
  nextOffset?: number;
}

interface ToolContext {
  cwd: string;
  root: string;
  readRoots?: string[];
}

function toMcpContent(result: AgentToolResult<unknown>): McpContent[] {
  return result.content.map((content) => {
    if (content.type === "text") {
      return { type: "text", text: content.text };
    }

    return {
      type: "image",
      data: content.data,
      mimeType: content.mimeType,
    };
  });
}

function formatToolError(error: unknown): McpContent[] {
  const message = error instanceof Error ? error.message : String(error);
  return [{ type: "text", text: message }];
}

function encodePowerShellCommand(script: string): string {
  return Buffer.from(script, "utf16le").toString("base64");
}

function utf8Base64(value: string): string {
  return Buffer.from(value, "utf8").toString("base64");
}

export function windowsBashPowerShellArgs(command: string, cwd: string): string[] {
  const encodedCommand = utf8Base64(command);
  const encodedCwd = utf8Base64(cwd);
  const script = [
    "$ErrorActionPreference = 'Stop'",
    `$cwd = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encodedCwd}'))`,
    `$bashCommand = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encodedCommand}'))`,
    "$bashCandidates = @()",
    "if ($env:ProgramFiles) {",
    "  $bashCandidates += Join-Path $env:ProgramFiles 'Git\\bin\\bash.exe'",
    "  $bashCandidates += Join-Path $env:ProgramFiles 'Git\\usr\\bin\\bash.exe'",
    "}",
    "$programFilesX86 = [Environment]::GetEnvironmentVariable('ProgramFiles(x86)')",
    "if ($programFilesX86) {",
    "  $bashCandidates += Join-Path $programFilesX86 'Git\\bin\\bash.exe'",
    "  $bashCandidates += Join-Path $programFilesX86 'Git\\usr\\bin\\bash.exe'",
    "}",
    "if ($env:LocalAppData) {",
    "  $bashCandidates += Join-Path $env:LocalAppData 'Programs\\Git\\bin\\bash.exe'",
    "  $bashCandidates += Join-Path $env:LocalAppData 'Programs\\Git\\usr\\bin\\bash.exe'",
    "}",
    "if ($env:PATH) {",
    "  $bashCandidates += $env:PATH -split ';' | Where-Object { $_ } | ForEach-Object { Join-Path $_ 'bash.exe' } | Where-Object { $_ -match '\\\\Git\\\\' }",
    "}",
    "$bashPath = $bashCandidates | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1",
    "if (-not $bashPath) { throw 'Git Bash bash.exe not found. Install Git for Windows or add Git bash.exe to PATH.' }",
    "Set-Location -LiteralPath $cwd",
    "& $bashPath -lc $bashCommand",
    "exit $LASTEXITCODE",
  ].join("\n");

  return [
    "-NoProfile",
    "-ExecutionPolicy",
    "Bypass",
    "-EncodedCommand",
    encodePowerShellCommand(script),
  ];
}

function shellOutput(stdout: string | Buffer | undefined, stderr: string | Buffer | undefined): string {
  return [stdout?.toString(), stderr?.toString()]
    .filter((part): part is string => Boolean(part))
    .join("");
}

async function runTool<TInput, TDetails = unknown>(
  execute: (input: TInput) => Promise<AgentToolResult<TDetails>>,
  input: TInput,
  context: ToolContext,
): Promise<ToolResponse<TDetails>> {
  try {
    const result = await execute(input);
    return {
      content: toMcpContent(result),
      details: result.details,
    };
  } catch (error) {
    return { content: formatToolError(error), isError: true };
  }
}

export async function readFileTool(input: ReadToolInput, context: ToolContext): Promise<ToolResponse<ReadFileToolDetails>> {
  const path = resolveAllowedPath(input.path, context.cwd, context.readRoots ?? [context.root]);
  if (input.offset !== undefined || input.limit !== undefined) {
    try {
      const range = await readTextFileRange({
        path,
        offset: input.offset,
        limit: input.limit,
      });

      const details: ReadFileToolDetails = {
        startLine: range.startLine,
        endLine: range.endLine,
        lineCount: range.lineCount,
        truncated: range.truncated,
      };
      if (range.nextOffset !== undefined) details.nextOffset = range.nextOffset;

      return {
        content: [{ type: "text", text: range.content }],
        details,
      };
    } catch (error) {
      return { content: formatToolError(error), isError: true };
    }
  }

  const tool = createReadTool(context.cwd);

  return runTool((params) => tool.execute("read_file", params), {
    path,
    offset: input.offset,
    limit: input.limit,
  }, context);
}

export async function writeFileTool(input: WriteToolInput, context: ToolContext): Promise<ToolResponse> {
  const path = resolveAllowedPath(input.path, context.cwd, [context.root]);
  const tool = createWriteTool(context.cwd);

  return runTool((params) => tool.execute("write_file", params), {
    path,
    content: input.content,
  }, context);
}

export async function editFileTool(input: EditToolInput, context: ToolContext): Promise<ToolResponse<EditToolDetails>> {
  const path = resolveAllowedPath(input.path, context.cwd, [context.root]);
  const tool = createEditTool(context.cwd);

  return runTool((params) => tool.execute("edit_file", params), {
    path,
    edits: input.edits,
  }, context);
}

export async function grepFilesTool(input: GrepToolInput, context: ToolContext): Promise<ToolResponse> {
  if (input.path) resolveAllowedPath(input.path, context.cwd, [context.root]);
  const tool = createGrepTool(context.cwd);

  return runTool((params) => tool.execute("grep_files", params), input, context);
}

export async function findFilesTool(input: FindToolInput, context: ToolContext): Promise<ToolResponse> {
  if (input.path) resolveAllowedPath(input.path, context.cwd, [context.root]);
  const tool = createFindTool(context.cwd);

  return runTool((params) => tool.execute("find_files", params), input, context);
}

export async function listDirectoryTool(input: LsToolInput, context: ToolContext): Promise<ToolResponse> {
  if (input.path) resolveAllowedPath(input.path, context.cwd, [context.root]);
  const tool = createLsTool(context.cwd);

  return runTool((params) => tool.execute("list_directory", params), input, context);
}

export async function runShellTool(input: BashToolInput, context: ToolContext): Promise<ToolResponse> {
  const timeout = input.timeout === undefined ? 30 : Math.min(input.timeout, 300);

  if (process.platform === "win32") {
    try {
      const { stdout, stderr } = await execFileAsync(
        "powershell.exe",
        windowsBashPowerShellArgs(input.command, context.cwd),
        {
          cwd: context.cwd,
          timeout: timeout * 1000,
          windowsHide: true,
        },
      );
      return { content: [{ type: "text", text: shellOutput(stdout, stderr) }] };
    } catch (error) {
      const shellError = error as ExecFileException & {
        stdout?: string | Buffer;
        stderr?: string | Buffer;
      };
      const output = shellOutput(shellError.stdout, shellError.stderr);
      return {
        content: [{ type: "text", text: output || shellError.message }],
        isError: true,
      };
    }
  }

  const tool = createBashTool(context.cwd);

  return runTool((params) => tool.execute("run_shell", params), {
    command: input.command,
    timeout,
  }, context);
}
