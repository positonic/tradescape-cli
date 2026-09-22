import { Command } from "commander";
import { getClient } from "../client.js";
import { printJson, info, run, fail, table, parseNumber } from "../output.js";

// --- pairs -----------------------------------------------------------------

export const pairsCommand = new Command("pairs").description(
  "Trading pairs and position maintenance",
);

pairsCommand
  .command("list")
  .description("List all known pairs")
  .option("-q, --query <text>", "Filter by substring")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: { query?: string; json?: boolean }) => {
      const pairs = await getClient().pairs.list();
      const filtered = options.query
        ? pairs.filter((p) =>
            p.symbol.toUpperCase().includes(options.query!.toUpperCase()),
          )
        : pairs;

      if (options.json) return printJson(filtered);
      if (filtered.length === 0) return info("No pairs found.");
      table(
        filtered.map((p) => ({ id: String(p.id), symbol: p.symbol })),
        ["id", "symbol"],
      );
    }),
  );

pairsCommand
  .command("resolve <symbol>")
  .description("Show which pair a symbol resolves to")
  .option("--json", "Output as JSON")
  .action(
    run(async (symbol: string, options: { json?: boolean }) => {
      const pair = await getClient().pairs.resolve(symbol);
      if (!pair) fail(`No pair matches "${symbol}".`);

      if (options.json) return printJson(pair);
      info(`${symbol} -> ${pair.symbol} (id ${pair.id})`);
    }),
  );

pairsCommand
  .command("validate-positions")
  .description("Check whether positions can be rebuilt from orders")
  .action(
    run(async () => {
      printJson(await getClient().pairs.validatePositions());
    }),
  );

pairsCommand
  .command("build-positions")
  .description("Recreate positions from existing orders")
  .option("-p, --pair <symbol>", "Only this pair")
  .option("--max-orders <number>", "Cap orders processed", "1000")
  .option("--execute", "Actually write (default is a dry run)")
  .action(
    run(async (options: {
      pair?: string;
      maxOrders: string;
      execute?: boolean;
    }) => {
      const dryRun = !options.execute;
      if (dryRun) info("Dry run — pass --execute to write.");

      printJson(
        await getClient().pairs.createPositionsFromOrders({
          pairFilter: options.pair,
          dryRun,
          maxOrders: parseNumber(options.maxOrders, "--max-orders"),
        }),
      );
    }),
  );

pairsCommand
  .command("delete-all-positions")
  .description("Delete every position (destructive)")
  .requiredOption("--confirm", "Required — this cannot be undone")
  .action(
    run(async () => {
      printJson(await getClient().pairs.deleteAllPositions());
    }),
  );

// --- daily -----------------------------------------------------------------

export const dailyCommand = new Command("daily").description(
  "Daily trading summaries and P&L",
);

dailyCommand
  .command("summary")
  .description("Summary for one day")
  .option("-d, --date <date>", "YYYY-MM-DD (default: today)")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: { date?: string; json?: boolean }) => {
      const summary = await getClient().daily.summary({ date: options.date });

      if (options.json) return printJson(summary);

      const s = summary.stats;
      info(`${summary.date}`);
      info(`  Net P&L:   ${s?.netPnL ?? 0}`);
      info(`  Trades:    ${s?.totalTrades ?? 0} (${s?.totalOrders ?? 0} orders)`);
      info(`  Win rate:  ${(s?.winRate ?? 0).toFixed(1)}% (${s?.winCount ?? 0}W / ${s?.lossCount ?? 0}L)`);
      info(`  Fees:      ${s?.totalFees ?? 0}`);

      if (summary.pairBreakdowns?.length) {
        info("");
        table(
          summary.pairBreakdowns.map((p) => ({
            pair: p.pair,
            trades: String(p.tradeCount),
            pnl: String(p.netPnL),
            fees: String(p.fees),
          })),
          ["pair", "trades", "pnl", "fees"],
        );
      }
    }),
  );

dailyCommand
  .command("pnl")
  .description("Aggregate P&L across a date range")
  .requiredOption("--from <date>", "YYYY-MM-DD")
  .requiredOption("--to <date>", "YYYY-MM-DD")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: { from: string; to: string; json?: boolean }) => {
      const pnl = await getClient().daily.pnl({
        from: options.from,
        to: options.to,
      });

      if (options.json) return printJson(pnl);

      info(`${pnl.from} → ${pnl.to}`);
      info(`  Net P&L:   ${pnl.netPnL}`);
      info(`  Trades:    ${pnl.totalTrades}`);
      info(`  Win rate:  ${pnl.winRate.toFixed(1)}% (${pnl.winCount}W / ${pnl.lossCount}L)`);
      info(`  Fees:      ${pnl.totalFees}`);
    }),
  );

dailyCommand
  .command("week")
  .description("The last 7 days, day by day")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: { json?: boolean }) => {
      const to = new Date();
      const from = new Date(to.getTime() - 6 * 86_400_000);
      const iso = (d: Date) => d.toISOString().split("T")[0]!;

      const pnl = await getClient().daily.pnl({ from: iso(from), to: iso(to) });

      if (options.json) return printJson(pnl);

      table(
        pnl.days.map((d) => ({
          date: d.date,
          pnl: String(d.stats?.netPnL ?? 0),
          trades: String(d.stats?.totalTrades ?? 0),
        })),
        ["date", "pnl", "trades"],
      );
      info(`\nTotal: ${pnl.netPnL} over ${pnl.totalTrades} trades`);
    }),
  );

// --- portfolio -------------------------------------------------------------

export const portfolioCommand = new Command("portfolio").description(
  "Balance snapshots",
);

portfolioCommand
  .command("snapshot")
  .description("Take a new balance snapshot from your exchanges")
  .option("-e, --exchange <exchange>", "Only this exchange")
  .action(
    run(async (options: { exchange?: string }) => {
      printJson(await getClient().portfolio.create({ exchange: options.exchange }));
    }),
  );

portfolioCommand
  .command("list")
  .description("List stored snapshots")
  .option("-e, --exchange <exchange>", "Filter by exchange")
  .option("-l, --limit <number>", "Limit results", "50")
  .action(
    run(async (options: { exchange?: string; limit: string }) => {
      printJson(
        await getClient().portfolio.list({
          exchange: options.exchange,
          limit: parseNumber(options.limit, "--limit"),
        }),
      );
    }),
  );

portfolioCommand
  .command("latest")
  .description("Show the most recent snapshot")
  .action(run(async () => printJson(await getClient().portfolio.latest())));

portfolioCommand
  .command("recent")
  .description("Show the last few snapshots")
  .option("-l, --limit <number>", "How many (max 10)", "5")
  .action(
    run(async (options: { limit: string }) => {
      printJson(
        await getClient().portfolio.recent({
          limit: parseNumber(options.limit, "--limit"),
        }),
      );
    }),
  );

portfolioCommand
  .command("stats")
  .description("Dashboard statistics")
  .action(
    run(async () => printJson(await getClient().portfolio.dashboardStats())),
  );

portfolioCommand
  .command("get <snapshotId>")
  .description("Show one snapshot")
  .action(
    run(async (snapshotId: string) => {
      printJson(await getClient().portfolio.get(snapshotId));
    }),
  );

portfolioCommand
  .command("compare <previousId> <currentId>")
  .description("Compare two snapshots")
  .action(
    run(async (previousId: string, currentId: string) => {
      printJson(await getClient().portfolio.compare(previousId, currentId));
    }),
  );

portfolioCommand
  .command("delete <snapshotId>")
  .description("Delete a snapshot")
  .action(
    run(async (snapshotId: string) => {
      await getClient().portfolio.delete(snapshotId);
      info(`Deleted snapshot ${snapshotId}`);
    }),
  );

portfolioCommand
  .command("cleanup")
  .description("Delete snapshots older than N days")
  .option("--retention-days <number>", "Days to keep", "30")
  .action(
    run(async (options: { retentionDays: string }) => {
      printJson(
        await getClient().portfolio.cleanup(
          parseNumber(options.retentionDays, "--retention-days"),
        ),
      );
    }),
  );

// --- sources ---------------------------------------------------------------

export const sourcesCommand = new Command("sources").description(
  "Setup sources (traders, channels, newsletters)",
);

sourcesCommand
  .command("list")
  .description("List your sources")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: { json?: boolean }) => {
      const sources = await getClient().sources.list();
      if (options.json) return printJson(sources);
      if (sources.length === 0) return info("No sources.");
      table(
        sources.map((s) => ({ id: String(s.id), name: s.name })),
        ["id", "name"],
      );
    }),
  );

sourcesCommand
  .command("create <name>")
  .description("Create a source")
  .action(
    run(async (name: string) => {
      const source = await getClient().sources.create(name);
      info(`Created source ${source.id}: ${source.name}`);
    }),
  );

// --- live ------------------------------------------------------------------

export const liveCommand = new Command("live").description(
  "Live exchange data streams",
);

liveCommand
  .command("subscribe")
  .description("Start a live data connection")
  .option("-e, --exchange <exchange>", "Only this exchange")
  .action(
    run(async (options: { exchange?: string }) => {
      printJson(await getClient().live.subscribe({ exchange: options.exchange }));
    }),
  );

liveCommand
  .command("unsubscribe")
  .description("Stop the live data connection")
  .action(run(async () => printJson(await getClient().live.unsubscribe())));

liveCommand
  .command("data")
  .description("Show the latest live data the server holds")
  .action(run(async () => printJson(await getClient().live.current())));

liveCommand
  .command("status")
  .description("Show live connection status")
  .action(run(async () => printJson(await getClient().live.status())));

// --- agents ----------------------------------------------------------------

export const agentsCommand = new Command("agents").description(
  "Mastra AI agents",
);

agentsCommand
  .command("list")
  .description("List available agents")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: { json?: boolean }) => {
      const agents = await getClient().agents.list();
      if (options.json) return printJson(agents);
      if (agents.length === 0) {
        return info("No agents available (is MASTRA_API_URL reachable?).");
      }
      table(
        agents.map((a) => ({
          id: a.id,
          name: a.name,
          instructions: a.instructions.slice(0, 60).replace(/\s+/g, " "),
        })),
        ["id", "name", "instructions"],
      );
    }),
  );

agentsCommand
  .command("ask <message>")
  .description("Ask an agent — routed automatically unless --agent is given")
  .option("-a, --agent <agentId>", "Send to this agent")
  .option("--json", "Output as JSON")
  .action(
    run(async (message: string, options: { agent?: string; json?: boolean }) => {
      const result = await getClient().agents.ask(message, {
        agentId: options.agent,
      });

      if (options.json) return printJson(result);
      info(`[${result.agentName}]`);
      process.stdout.write(`${result.response}\n`);
    }),
  );

// --- video / transcription -------------------------------------------------

export const videoCommand = new Command("video").description(
  "Video ingestion and search",
);

videoCommand
  .command("list")
  .description("List your videos")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: { json?: boolean }) => {
      printJson(await getClient().video.list());
    }),
  );

videoCommand
  .command("add <url>")
  .description("Queue a YouTube URL for transcription")
  .action(
    run(async (url: string) => {
      printJson(await getClient().video.create(url));
    }),
  );

videoCommand
  .command("search <query>")
  .description("Semantic search over transcriptions")
  .option("-l, --limit <number>", "Limit results", "5")
  .action(
    run(async (query: string, options: { limit: string }) => {
      printJson(
        await getClient().video.search({
          query,
          limit: parseNumber(options.limit, "--limit"),
        }),
      );
    }),
  );

videoCommand
  .command("count")
  .description("How many videos are indexed")
  .action(
    run(async () => {
      process.stdout.write(`${await getClient().video.count()}\n`);
    }),
  );

export const transcriptionCommand = new Command("transcription").description(
  "Transcription sessions",
);

transcriptionCommand
  .command("list")
  .description("List transcription sessions")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: { json?: boolean }) => {
      const sessions = await getClient().transcription.list();
      if (options.json) return printJson(sessions);
      if (sessions.length === 0) return info("No transcription sessions.");
      table(
        sessions.map((s) => ({
          id: s.id,
          title: s.title ?? "(untitled)",
          chars: String(s.transcription?.length ?? 0),
        })),
        ["id", "title", "chars"],
      );
    }),
  );

transcriptionCommand
  .command("get <id>")
  .description("Show one session")
  .action(
    run(async (id: string) => {
      const session = await getClient().transcription.get(id);
      if (!session) fail(`No transcription session ${id}.`);
      printJson(session);
    }),
  );

transcriptionCommand
  .command("create <text>")
  .description("Create a session from pasted text")
  .option("-t, --title <title>", "Session title")
  .action(
    run(async (text: string, options: { title?: string }) => {
      const session = await getClient().transcription.createFromPaste(
        text,
        options.title,
      );
      info(`Created session ${session.id}`);
    }),
  );

transcriptionCommand
  .command("rename <id> <title>")
  .description("Rename a session")
  .action(
    run(async (id: string, title: string) => {
      await getClient().transcription.rename(id, title);
      info(`Renamed ${id}`);
    }),
  );
