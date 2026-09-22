import { Command } from "commander";
import { readFileSync } from "fs";
import { getClient } from "../client.js";
import type { Alert, ParsedAlert } from "tradescape-sdk";
import { printJson, info, run, fail, table, parseNumber } from "../output.js";

export const alertsCommand = new Command("alerts").description(
  "Manage price and candle-close alerts",
);

alertsCommand
  .command("list")
  .description("List your alerts")
  .option("-s, --status <status>", "pending, triggered or cancelled")
  .option("-p, --pair <symbol>", "Filter by pair, e.g. BTC/USDT")
  .option("-l, --limit <number>", "Limit results")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: {
      status?: string;
      pair?: string;
      limit?: string;
      json?: boolean;
    }) => {
      const alerts = await getClient().alerts.list({
        status: options.status
          ? (options.status.toUpperCase() as Alert["status"])
          : undefined,
        pair: options.pair,
        limit: parseNumber(options.limit, "--limit"),
      });

      if (options.json) return printJson(alerts);
      if (alerts.length === 0) return info("No alerts found.");

      table(
        alerts.map((a) => ({
          id: a.id,
          pair: a.pair?.symbol ?? String(a.pairId),
          type: a.type,
          when: `${a.direction === "ABOVE" ? "≥" : "≤"} ${a.threshold}`,
          interval: a.interval ?? "-",
          status: a.status,
        })),
        ["id", "pair", "type", "when", "interval", "status"],
      );
    }),
  );

alertsCommand
  .command("get <id>")
  .description("Show one alert")
  .option("--json", "Output as JSON")
  .action(
    run(async (id: string, options: { json?: boolean }) => {
      const alert = await getClient().alerts.get(id);
      if (!alert) fail(`No alert with id ${id}.`);

      if (options.json) return printJson(alert);
      info(
        `${alert.pair?.symbol ?? alert.pairId} ${alert.type} ${alert.direction} ${alert.threshold}` +
          `${alert.interval ? ` (${alert.interval})` : ""} — ${alert.status}`,
      );
    }),
  );

alertsCommand
  .command("create")
  .description("Create an alert")
  .requiredOption("-p, --pair <symbol>", "Pair or coin, e.g. BTC/USDT or BTC")
  .requiredOption("-t, --threshold <price>", "Price level")
  .requiredOption("-d, --direction <dir>", "above or below")
  .option("--type <type>", "price or candle", "price")
  .option("-i, --interval <interval>", "Candle interval, e.g. 4h (candle only)")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: {
      pair: string;
      threshold: string;
      direction: string;
      type: string;
      interval?: string;
      json?: boolean;
    }) => {
      const alert = await getClient().alerts.create({
        pair: options.pair,
        // Passed as a string so a price like 0.00000123 keeps its precision.
        threshold: options.threshold,
        direction: options.direction as "above" | "below",
        type: options.type as "price" | "candle",
        interval: options.interval,
      });

      if (options.json) return printJson(alert);
      info(
        `Created ${alert.id}: ${alert.pair?.symbol ?? alert.pairId} ` +
          `${alert.type} ${alert.direction} ${alert.threshold}` +
          `${alert.interval ? ` (${alert.interval})` : ""}`,
      );
    }),
  );

alertsCommand
  .command("update <id>")
  .description("Change an alert's threshold, direction, interval or status")
  .option("-t, --threshold <price>", "New price level")
  .option("-d, --direction <dir>", "above or below")
  .option("-i, --interval <interval>", "New candle interval")
  .option("-s, --status <status>", "pending, triggered or cancelled")
  .option("--json", "Output as JSON")
  .action(
    run(async (id: string, options: {
      threshold?: string;
      direction?: string;
      interval?: string;
      status?: string;
      json?: boolean;
    }) => {
      if (
        !options.threshold &&
        !options.direction &&
        !options.interval &&
        !options.status
      ) {
        fail("Nothing to update — pass at least one of -t, -d, -i or -s.");
      }

      const alert = await getClient().alerts.update(id, {
        threshold: options.threshold,
        direction: options.direction as "above" | "below" | undefined,
        interval: options.interval,
        status: options.status as "pending" | "cancelled" | undefined,
      });

      if (options.json) return printJson(alert);
      info(`Updated ${alert.id}: ${alert.direction} ${alert.threshold} — ${alert.status}`);
    }),
  );

alertsCommand
  .command("cancel <id>")
  .description("Mark an alert cancelled (keeps the record)")
  .action(
    run(async (id: string) => {
      const alert = await getClient().alerts.cancel(id);
      info(`Cancelled ${alert.id}`);
    }),
  );

alertsCommand
  .command("delete <id>")
  .description("Delete an alert permanently")
  .action(
    run(async (id: string) => {
      await getClient().alerts.delete(id);
      info(`Deleted ${id}`);
    }),
  );

alertsCommand
  .command("parse")
  .description("Turn free-form text into structured alerts (does not create them)")
  .option("-t, --text <text>", "Text to parse")
  .option("-f, --file <path>", "Read the text from a file ('-' for stdin)")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: { text?: string; file?: string; json?: boolean }) => {
      const text = await readText(options);
      const parsed = await getClient().alerts.parse(text);

      if (options.json) return printJson(parsed);
      printParsed(parsed.alerts);
      if (parsed.unparseable.length > 0) {
        info(`\nCould not parse ${parsed.unparseable.length} line(s):`);
        for (const line of parsed.unparseable) info(`  ${line}`);
      }
    }),
  );

alertsCommand
  .command("import")
  .description("Parse free-form text and create every alert it finds")
  .option("-t, --text <text>", "Text to parse")
  .option("-f, --file <path>", "Read the text from a file ('-' for stdin)")
  .option("--dry-run", "Show what would be created, then stop")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: {
      text?: string;
      file?: string;
      dryRun?: boolean;
      json?: boolean;
    }) => {
      const client = getClient();
      const text = await readText(options);

      if (options.dryRun) {
        const parsed = await client.alerts.parse(text);
        if (options.json) return printJson({ dryRun: true, ...parsed });

        printParsed(parsed.alerts);
        const valid = parsed.alerts.filter((a) => a.isValid).length;
        info(`\nWould create ${valid} alert(s). Re-run without --dry-run.`);
        return;
      }

      const { result, skipped } = await client.alerts.createFromText(text);

      if (options.json) return printJson({ result, skipped });

      info(`Created ${result.created} alert(s).`);
      if (result.failed > 0) {
        info(`${result.failed} failed:`);
        for (const error of result.errors) info(`  ${error}`);
      }
      if (skipped.length > 0) {
        info(`Skipped ${skipped.length} unmatched:`);
        for (const s of skipped) {
          info(`  ${s.coinSymbol} — ${s.validationError ?? "invalid"}`);
        }
      }
      // Partial failure is still a failure for a script calling us.
      if (result.failed > 0) process.exit(1);
    }),
  );

async function readText(options: {
  text?: string;
  file?: string;
}): Promise<string> {
  if (options.text) return options.text;

  if (options.file === "-") {
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks).toString("utf-8");
  }

  if (options.file) return readFileSync(options.file, "utf-8");

  fail("Provide text with --text, or a file with --file (use '-' for stdin).");
}

function printParsed(alerts: ParsedAlert[]): void {
  if (alerts.length === 0) return info("Nothing parsed.");

  table(
    alerts.map((a) => ({
      coin: a.coinSymbol,
      pair: a.pairSymbol ?? "(no match)",
      type: a.type,
      when: `${a.direction === "ABOVE" ? "≥" : "≤"} ${a.threshold}`,
      interval: a.interval ?? "-",
      confidence: a.confidence,
      valid: a.isValid ? "yes" : "no",
    })),
    ["coin", "pair", "type", "when", "interval", "confidence", "valid"],
  );
}
