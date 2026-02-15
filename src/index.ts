#!/usr/bin/env node

import { Command } from "commander";
import { configCommand } from "./commands/config.js";
import { setupsCommand } from "./commands/setups.js";
import { alertsCommand } from "./commands/alerts.js";
import { tradesCommand } from "./commands/trades.js";
import { dailyCommand } from "./commands/daily.js";
import { isAuthenticated } from "tradescape-sdk";

const program = new Command();

program
  .name("ts")
  .description("Tradescape CLI - manage your trading setups, alerts, and trades")
  .version("0.1.0");

// Add commands
program.addCommand(configCommand);
program.addCommand(setupsCommand);
program.addCommand(alertsCommand);
program.addCommand(tradesCommand);
program.addCommand(dailyCommand);

// Quick status command
program
  .command("status")
  .description("Check connection and auth status")
  .action(async () => {
    if (!isAuthenticated()) {
      console.log("❌ Not authenticated");
      console.log("   Run: ts config set-token <your-token>");
      process.exit(1);
    }

    console.log("✓ Token configured");
    console.log("  Testing connection...");

    try {
      const { getClient } = await import("./client.js");
      const client = getClient();

      // Try to fetch something simple
      await client.setups.list({ limit: 1 });

      console.log("✓ Connection successful");
    } catch (error) {
      console.log("❌ Connection failed");
      console.log(`   ${error instanceof Error ? error.message : error}`);
      process.exit(1);
    }
  });

// Handle unknown commands
program.on("command:*", () => {
  console.error(`Unknown command: ${program.args.join(" ")}`);
  console.log("Run 'ts --help' to see available commands.");
  process.exit(1);
});

// Parse args
program.parse();
