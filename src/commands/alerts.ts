import { Command } from "commander";
import { getClient } from "../client.js";
import type { Alert } from "tradescape-sdk";

export const alertsCommand = new Command("alerts")
  .description("Manage price alerts");

alertsCommand
  .command("list")
  .description("List all alerts")
  .option("-s, --status <status>", "Filter by status (pending, triggered, cancelled)")
  .option("-p, --pair <symbol>", "Filter by pair symbol")
  .option("-l, --limit <number>", "Limit results", "20")
  .option("--json", "Output as JSON")
  .action(async (options) => {
    try {
      const client = getClient();
      const alerts = await client.alerts.list({
        status: options.status,
        pair: options.pair,
        limit: parseInt(options.limit),
      });

      if (options.json) {
        console.log(JSON.stringify(alerts, null, 2));
      } else {
        if (!alerts || alerts.length === 0) {
          console.log("No alerts found.");
          return;
        }

        console.log(`\nFound ${alerts.length} alert(s):\n`);
        for (const alert of alerts) {
          printAlert(alert);
        }
      }
    } catch (error) {
      console.error("Error fetching alerts:", error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

alertsCommand
  .command("create")
  .description("Create a new price alert")
  .requiredOption("-p, --pair <symbol>", "Trading pair (e.g., BTC/USDT)")
  .requiredOption("-t, --threshold <price>", "Price threshold")
  .requiredOption("-d, --direction <dir>", "Direction (above/below)")
  .option("--type <type>", "Alert type (price/candle)", "price")
  .option("-m, --message <text>", "Alert message")
  .action(async (options) => {
    try {
      const client = getClient();

      const alert = await client.alerts.create({
        pair: options.pair,
        threshold: parseFloat(options.threshold),
        direction: options.direction as "above" | "below",
        type: options.type as "price" | "candle",
        message: options.message,
      });

      console.log(`✓ Alert created (ID: ${alert.id})`);
      console.log(`  ${options.pair} ${options.direction} $${options.threshold}`);
    } catch (error) {
      console.error("Error creating alert:", error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

alertsCommand
  .command("delete <id>")
  .description("Delete an alert")
  .action(async (id: string) => {
    try {
      const client = getClient();
      await client.alerts.delete(id);
      console.log(`✓ Alert ${id} deleted`);
    } catch (error) {
      console.error("Error deleting alert:", error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

function printAlert(alert: Alert): void {
  const direction = alert.direction === "above" ? "↑" : "↓";
  const statusIcon =
    alert.status === "pending" ? "⏳" :
    alert.status === "triggered" ? "✅" : "❌";
  console.log(`${statusIcon} ${alert.pair?.symbol || "Unknown"} ${direction} $${alert.threshold}`);
  console.log(`   Type: ${alert.type} | Status: ${alert.status}`);
  console.log();
}
