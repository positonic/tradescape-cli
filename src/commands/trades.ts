import { Command } from "commander";
import { getClient } from "../client.js";
import { printJson, info, run, table, parseNumber } from "../output.js";

export const tradesCommand = new Command("trades").description(
  "Trades, orders and positions",
);

tradesCommand
  .command("list")
  .description("List your trades")
  .option("-p, --pair <symbol>", "Filter by pair")
  .option("-l, --limit <number>", "Limit results", "50")
  .option("-o, --offset <number>", "Offset for pagination", "0")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: {
      pair?: string;
      limit: string;
      offset: string;
      json?: boolean;
    }) => {
      const result = await getClient().trades.list({
        pair: options.pair,
        limit: parseNumber(options.limit, "--limit"),
        offset: parseNumber(options.offset, "--offset"),
      });

      if (options.json) return printJson(result);
      printRows(result, ["id", "pair", "type", "price", "vol", "time"]);
    }),
  );

tradesCommand
  .command("orders")
  .description("List your orders")
  .option("-p, --pair <symbol>", "Filter by pair")
  .option("-l, --limit <number>", "Limit results", "50")
  .option("-o, --offset <number>", "Offset for pagination", "0")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: {
      pair?: string;
      limit: string;
      offset: string;
      json?: boolean;
    }) => {
      const result = await getClient().trades.orders({
        pair: options.pair,
        limit: parseNumber(options.limit, "--limit"),
        offset: parseNumber(options.offset, "--offset"),
      });

      if (options.json) return printJson(result);
      printRows(result, ["id", "pair", "type", "price", "amount", "time"]);
    }),
  );

tradesCommand
  .command("positions")
  .description("List your positions")
  .option("-p, --pair <symbol>", "Filter by pair")
  .option("-s, --status <status>", "Filter by status")
  .option("-l, --limit <number>", "Limit results", "50")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: {
      pair?: string;
      status?: string;
      limit: string;
      json?: boolean;
    }) => {
      const result = await getClient().trades.positions({
        pair: options.pair,
        status: options.status,
        limit: parseNumber(options.limit, "--limit"),
      });

      if (options.json) return printJson(result);
      printRows(result, ["id", "pair", "direction", "status", "amount"]);
    }),
  );

tradesCommand
  .command("position <id>")
  .description("Show one position with its trades and orders")
  .option("--json", "Output as JSON")
  .action(
    run(async (id: string, options: { json?: boolean }) => {
      const client = getClient();
      const positionId = parseNumber(id, "position id")!;

      const [position, trades, orders] = await Promise.all([
        client.trades.position(positionId),
        client.trades.tradesForPosition(positionId),
        client.trades.ordersForPosition(positionId),
      ]);

      if (options.json) return printJson({ position, trades, orders });

      printJson(position);
      info("\nTrades:");
      printRows(trades, ["id", "pair", "type", "price", "vol"]);
      info("\nOrders:");
      printRows(orders, ["id", "pair", "type", "price"]);
    }),
  );

tradesCommand
  .command("sync")
  .description("Pull trades from an exchange into the platform")
  .option("-e, --exchange <exchange>", "Sync one exchange (default: all stored)")
  .option("-m, --mode <mode>", "full or incremental")
  .option("--since <date>", "Only trades at or after this ISO date")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: {
      exchange?: string;
      mode?: string;
      since?: string;
      json?: boolean;
    }) => {
      let since: Date | undefined;
      if (options.since) {
        since = new Date(options.since);
        if (Number.isNaN(since.getTime())) {
          throw new Error(`--since must be a date, got "${options.since}".`);
        }
      }

      info(
        `Syncing ${options.exchange ?? "all stored exchanges"}… this can take a while.`,
      );

      const result = await getClient().trades.sync({
        exchange: options.exchange,
        mode: options.mode as "full" | "incremental" | undefined,
        since,
      });

      if (options.json) return printJson(result);
      printJson(result);
    }),
  );

/** Best-effort table over a response whose shape varies by procedure. */
function printRows(result: unknown, columns: string[]): void {
  const rows = Array.isArray(result)
    ? result
    : ((result as { items?: unknown[] })?.items ??
      (result as { trades?: unknown[] })?.trades ??
      (result as { orders?: unknown[] })?.orders ??
      (result as { positions?: unknown[] })?.positions);

  if (!Array.isArray(rows) || rows.length === 0) {
    info("No results.");
    return;
  }

  const records = rows as Record<string, unknown>[];
  const present = columns.filter((c) => records.some((r) => r[c] != null));
  const shown = present.length > 0 ? present : Object.keys(records[0]!).slice(0, 6);

  table(
    records.map((row) => {
      const out: Record<string, string> = {};
      for (const col of shown) out[col] = formatCell(row[col]);
      return out;
    }),
    shown,
  );
}

function formatCell(value: unknown): string {
  if (value == null) return "-";
  if (typeof value === "object") {
    const symbol = (value as { symbol?: string }).symbol;
    return symbol ?? JSON.stringify(value);
  }
  return String(value);
}
