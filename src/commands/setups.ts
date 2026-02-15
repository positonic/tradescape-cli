import { Command } from "commander";
import { getClient } from "../client.js";
import type { Setup } from "tradescape-sdk";

export const setupsCommand = new Command("setups")
  .description("Manage trading setups");

setupsCommand
  .command("list")
  .description("List all setups")
  .option("-s, --status <status>", "Filter by status (active, closed, cancelled)")
  .option("-l, --limit <number>", "Limit results", "20")
  .option("--json", "Output as JSON")
  .action(async (options) => {
    try {
      const client = getClient();
      const setups = await client.setups.list({
        status: options.status,
        limit: parseInt(options.limit),
      });

      if (options.json) {
        console.log(JSON.stringify(setups, null, 2));
      } else {
        if (!setups || setups.length === 0) {
          console.log("No setups found.");
          return;
        }

        console.log(`\nFound ${setups.length} setup(s):\n`);
        for (const setup of setups) {
          printSetup(setup);
        }
      }
    } catch (error) {
      console.error("Error fetching setups:", error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

setupsCommand
  .command("get <id>")
  .description("Get a specific setup by ID")
  .option("--json", "Output as JSON")
  .action(async (id: string, options) => {
    try {
      const client = getClient();
      const setup = await client.setups.get(parseInt(id));

      if (options.json) {
        console.log(JSON.stringify(setup, null, 2));
      } else {
        if (!setup) {
          console.log("Setup not found.");
          return;
        }
        printSetup(setup, true);
      }
    } catch (error) {
      console.error("Error fetching setup:", error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

setupsCommand
  .command("create")
  .description("Create a new setup")
  .requiredOption("-p, --pair <symbol>", "Trading pair (e.g., BTC/USDT)")
  .requiredOption("-d, --direction <direction>", "Direction (long/short)")
  .option("-e, --entry <price>", "Entry price")
  .option("-t, --tp <price>", "Take profit price")
  .option("-s, --sl <price>", "Stop loss price")
  .option("--timeframe <tf>", "Timeframe (e.g., 1h, 4h, 1d)")
  .option("-n, --notes <text>", "Notes/content")
  .action(async (options) => {
    try {
      const client = getClient();

      const setup = await client.setups.create({
        pair: options.pair,
        direction: options.direction as "long" | "short",
        entryPrice: options.entry ? parseFloat(options.entry) : undefined,
        takeProfitPrice: options.tp ? parseFloat(options.tp) : undefined,
        stopPrice: options.sl ? parseFloat(options.sl) : undefined,
        timeframe: options.timeframe,
        notes: options.notes,
      });

      console.log(`✓ Setup created (ID: ${setup.id})`);
    } catch (error) {
      console.error("Error creating setup:", error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

function printSetup(setup: Setup, detailed = false): void {
  const direction = setup.direction === "long" ? "🟢 LONG" : "🔴 SHORT";
  console.log(`${direction} ${setup.pair?.symbol || "Unknown"}`);
  console.log(`  Status: ${setup.status}`);
  if (setup.entryPrice) console.log(`  Entry: $${setup.entryPrice}`);
  if (setup.takeProfitPrice) console.log(`  TP: $${setup.takeProfitPrice}`);
  if (setup.stopPrice) console.log(`  SL: $${setup.stopPrice}`);
  
  if (detailed) {
    if (setup.timeframe) console.log(`  Timeframe: ${setup.timeframe}`);
    if (setup.content) console.log(`  Notes: ${setup.content}`);
  }
  
  console.log(`  Created: ${new Date(setup.createdAt).toLocaleDateString()}`);
  console.log();
}
