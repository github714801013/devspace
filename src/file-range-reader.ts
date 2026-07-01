import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

export interface TextFileRange {
  content: string;
  startLine: number;
  endLine: number;
  lineCount: number;
  truncated: boolean;
  nextOffset?: number;
}

export interface ReadTextFileRangeInput {
  path: string;
  offset?: number;
  limit?: number;
}

const DEFAULT_RANGE_OFFSET = 1;

export async function readTextFileRange(input: ReadTextFileRangeInput): Promise<TextFileRange> {
  const startLine = input.offset ?? DEFAULT_RANGE_OFFSET;
  const maxLines = input.limit;
  const selectedLines: string[] = [];
  let currentLine = 0;
  let truncated = false;

  const stream = createReadStream(input.path, { encoding: "utf8" });
  const lines = createInterface({
    input: stream,
    crlfDelay: Infinity,
  });

  try {
    for await (const line of lines) {
      currentLine += 1;
      if (currentLine < startLine) continue;

      if (maxLines !== undefined && selectedLines.length >= maxLines) {
        truncated = true;
        lines.close();
        stream.destroy();
        break;
      }

      selectedLines.push(line);
    }
  } finally {
    lines.close();
    stream.destroy();
  }

  const lineCount = selectedLines.length;
  const endLine = lineCount === 0 ? startLine - 1 : startLine + lineCount - 1;

  const range: TextFileRange = {
    content: lineCount === 0 ? "" : `${selectedLines.join("\n")}\n`,
    startLine,
    endLine,
    lineCount,
    truncated,
  };
  if (truncated) range.nextOffset = endLine + 1;

  return range;
}
