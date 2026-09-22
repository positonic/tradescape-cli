import { createInterface } from "node:readline/promises";

/**
 * Shared output discipline for every command.
 *
 * Rules: data goes to stdout, diagnostics to stderr, failures exit non-zero.
 * That is what makes the CLI safe to call from a script — or from an agent
 * that shells out to it and parses `--json`.
 */

export function printJson(value: unknown): void {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

export function info(message: string): void {
  process.stderr.write(`${message}\n`);
}

/** Wraps a command action so every command fails the same way. */
export function run<TArgs extends unknown[]>(
  action: (...args: TArgs) => Promise<void>,
): (...args: TArgs) => Promise<void> {
  return async (...args: TArgs) => {
    try {
      await action(...args);
    } catch (error) {
      fail(error);
    }
  };
}

export function fail(error: unknown): never {
  const message =
    error instanceof Error ? error.message : String(error ?? "Unknown error");
  process.stderr.write(`Error: ${message}\n`);
  process.exit(1);
}

export function parseNumber(value: string | undefined, label: string): number | undefined {
  if (value === undefined) return undefined;
  const parsed = Number(value);
  if (Number.isNaN(parsed)) {
    fail(`${label} must be a number, got "${value}".`);
  }
  return parsed;
}

/** Renders a list of records as an aligned table on stdout. */
export function table(
  rows: Record<string, string>[],
  columns: string[],
): void {
  if (rows.length === 0) return;

  const widths = columns.map((col) =>
    Math.max(col.length, ...rows.map((r) => (r[col] ?? "").length)),
  );

  const line = (cells: string[]) =>
    cells.map((c, i) => c.padEnd(widths[i]!)).join("  ").trimEnd();

  process.stdout.write(`${line(columns)}\n`);
  process.stdout.write(`${widths.map((w) => "-".repeat(w)).join("  ")}\n`);
  for (const row of rows) {
    process.stdout.write(`${line(columns.map((c) => row[c] ?? ""))}\n`);
  }
}

/** Asks a question on stderr and reads the answer from stdin. */
export async function prompt(question: string): Promise<string> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stderr,
  });
  try {
    return (await rl.question(question)).trim();
  } finally {
    rl.close();
  }
}
