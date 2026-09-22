import { Command } from "commander";
import { getClient } from "../client.js";
import type { Setup } from "tradescape-sdk";
import { printJson, info, run, fail, table, parseNumber } from "../output.js";

export const setupsCommand = new Command("setups").description(
  "Manage trading setups",
);

function printSetups(setups: Setup[]): void {
  table(
    setups.map((s) => ({
      id: s.id,
      pair: s.pair?.symbol ?? String(s.pairId),
      direction: s.direction,
      entry: s.entryPrice == null ? "-" : String(s.entryPrice),
      tp: s.takeProfitPrice == null ? "-" : String(s.takeProfitPrice),
      sl: s.stopPrice == null ? "-" : String(s.stopPrice),
      status: s.status ?? "-",
      privacy: s.privacy ?? "-",
    })),
    ["id", "pair", "direction", "entry", "tp", "sl", "status", "privacy"],
  );
}

setupsCommand
  .command("list")
  .description("List your setups")
  .option("-s, --status <status>", "Filter by status")
  .option("-l, --limit <number>", "Limit results")
  .option("--public", "Only public setups")
  .option("--private", "Only private setups")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: {
      status?: string;
      limit?: string;
      public?: boolean;
      private?: boolean;
      json?: boolean;
    }) => {
      const client = getClient();
      const filters = {
        status: options.status,
        limit: parseNumber(options.limit, "--limit"),
      };

      const setups = options.public
        ? await client.setups.listPublic(filters)
        : options.private
          ? await client.setups.listPrivate(filters)
          : await client.setups.list(filters);

      if (options.json) return printJson(setups);
      if (setups.length === 0) return info("No setups found.");
      printSetups(setups);
    }),
  );

setupsCommand
  .command("get <id>")
  .description("Show one setup")
  .option("--json", "Output as JSON")
  .action(
    run(async (id: string, options: { json?: boolean }) => {
      const setup = await getClient().setups.get(id);
      if (!setup) fail(`No setup with id ${id}.`);

      if (options.json) return printJson(setup);
      printSetups([setup]);
      if (setup.content) info(`\n${setup.content}`);
    }),
  );

setupsCommand
  .command("create")
  .description("Create a setup")
  .requiredOption("-p, --pair <symbol>", "Pair or coin, e.g. BTC/USDT")
  .requiredOption("-d, --direction <direction>", "long or short")
  .option("-e, --entry <price>", "Entry price")
  .option("-t, --tp <price>", "Take profit price")
  .option("-s, --sl <price>", "Stop loss price")
  .option("--timeframe <tf>", "Timeframe, e.g. 4h")
  .option("-n, --notes <text>", "Notes / content")
  .option("--public", "Make the setup public")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: {
      pair: string;
      direction: string;
      entry?: string;
      tp?: string;
      sl?: string;
      timeframe?: string;
      notes?: string;
      public?: boolean;
      json?: boolean;
    }) => {
      const setup = await getClient().setups.create({
        pair: options.pair,
        direction: options.direction,
        entryPrice: parseNumber(options.entry, "--entry"),
        takeProfitPrice: parseNumber(options.tp, "--tp"),
        stopPrice: parseNumber(options.sl, "--sl"),
        timeframe: options.timeframe,
        notes: options.notes,
        privacy: options.public ? "public" : "private",
      });

      if (options.json) return printJson(setup);
      info(`Created setup ${setup.id}`);
    }),
  );

setupsCommand
  .command("update <id>")
  .description("Update a setup's price levels")
  .option("-e, --entry <price>", "Entry price")
  .option("-t, --tp <price>", "Take profit price")
  .option("-s, --sl <price>", "Stop loss price")
  .option("--json", "Output as JSON")
  .action(
    run(async (id: string, options: {
      entry?: string;
      tp?: string;
      sl?: string;
      json?: boolean;
    }) => {
      if (!options.entry && !options.tp && !options.sl) {
        fail("Nothing to update — pass at least one of -e, -t or -s.");
      }

      // The server replaces all three levels, so carry over the ones the user
      // did not name rather than silently clearing them.
      const current = await getClient().setups.get(id);
      if (!current) fail(`No setup with id ${id}.`);

      const setup = await getClient().setups.updatePrices(id, {
        entryPrice: parseNumber(options.entry, "--entry") ?? current.entryPrice,
        takeProfitPrice: parseNumber(options.tp, "--tp") ?? current.takeProfitPrice,
        stopPrice: parseNumber(options.sl, "--sl") ?? current.stopPrice,
      });

      if (options.json) return printJson(setup);
      info(`Updated setup ${id}`);
    }),
  );

setupsCommand
  .command("notes <id> <text>")
  .description("Replace a setup's notes")
  .action(
    run(async (id: string, text: string) => {
      await getClient().setups.updateContent(id, text);
      info(`Updated notes on ${id}`);
    }),
  );

setupsCommand
  .command("privacy <id> <privacy>")
  .description("Set a setup public or private")
  .action(
    run(async (id: string, privacy: string) => {
      if (privacy !== "public" && privacy !== "private") {
        fail('Privacy must be "public" or "private".');
      }
      await getClient().setups.updatePrivacy(id, privacy);
      info(`Setup ${id} is now ${privacy}.`);
    }),
  );

setupsCommand
  .command("source <id> <sourceId>")
  .description("Attach a setup to a source ('none' to clear)")
  .action(
    run(async (id: string, sourceId: string) => {
      const value =
        sourceId === "none" ? null : parseNumber(sourceId, "sourceId")!;
      await getClient().setups.updateSource(id, value);
      info(`Updated source on ${id}`);
    }),
  );

setupsCommand
  .command("pair <id> <pair>")
  .description("Move a setup to a different pair")
  .action(
    run(async (id: string, pair: string) => {
      const client = getClient();
      const resolved = await client.pairs.resolve(pair);
      if (!resolved) fail(`No pair matches "${pair}".`);

      await client.setups.updatePair(id, resolved.id);
      info(`Setup ${id} moved to ${resolved.symbol}`);
    }),
  );

setupsCommand
  .command("activate <ids...>")
  .description("Mark one or more setups active")
  .action(
    run(async (ids: string[]) => {
      await getClient().setups.setActiveStatus(ids, "active");
      info(`Activated ${ids.length} setup(s).`);
    }),
  );

setupsCommand
  .command("deactivate <ids...>")
  .description("Mark one or more setups inactive")
  .action(
    run(async (ids: string[]) => {
      await getClient().setups.setActiveStatus(ids, "inactive");
      info(`Deactivated ${ids.length} setup(s).`);
    }),
  );

setupsCommand
  .command("delete <id>")
  .description("Delete a setup")
  .action(
    run(async (id: string) => {
      await getClient().setups.delete(id);
      info(`Deleted setup ${id}`);
    }),
  );

setupsCommand
  .command("from-transcription <transcriptionId>")
  .description("Extract setups from a transcription session")
  .option("--json", "Output as JSON")
  .action(
    run(async (transcriptionId: string, options: { json?: boolean }) => {
      const result = await getClient().setups.createFromTranscription(
        transcriptionId,
      );
      if (options.json) return printJson(result);
      info("Setups extracted.");
    }),
  );
