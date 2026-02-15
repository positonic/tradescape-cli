import { Command } from "commander";
import { getClient } from "../client.js";

export const dailyCommand = new Command("daily")
  .description("Daily summaries and reports");

dailyCommand
  .command("summary")
  .description("Get today's trading summary")
  .option("-d, --date <date>", "Specific date (YYYY-MM-DD)")
  .option("--json", "Output as JSON")
  .action(async (options) => {
    try {
      const client = getClient();
      const summary = await client.daily.summary({
        date: options.date,
      });

      if (options.json) {
        console.log(JSON.stringify(summary, null, 2));
      } else {
        console.log("\n📊 Daily Summary");
        console.log("─".repeat(40));

        if (summary.trades) {
          console.log(`\nTrades: ${summary.trades.count || 0}`);
          if (summary.trades.pnl !== undefined) {
            const pnlIcon = summary.trades.pnl >= 0 ? "🟢" : "🔴";
            console.log(`${pnlIcon} P&L: $${summary.trades.pnl.toFixed(2)}`);
          }
        }

        if (summary.alerts) {
          console.log(`\nAlerts triggered: ${summary.alerts.triggered || 0}`);
          console.log(`Alerts pending: ${summary.alerts.pending || 0}`);
        }

        if (summary.setups) {
          console.log(`\nActive setups: ${summary.setups.active || 0}`);
          console.log(`Setups created today: ${summary.setups.created || 0}`);
        }
      }
    } catch (error) {
      console.error("Error fetching summary:", error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

dailyCommand
  .command("pnl")
  .description("Get P&L for a date range")
  .option("--from <date>", "Start date (YYYY-MM-DD)")
  .option("--to <date>", "End date (YYYY-MM-DD)")
  .option("--json", "Output as JSON")
  .action(async (options) => {
    try {
      const client = getClient();
      const pnl = await client.daily.pnl({
        from: options.from,
        to: options.to,
      });

      if (options.json) {
        console.log(JSON.stringify(pnl, null, 2));
      } else {
        console.log("\n💰 P&L Report");
        console.log("─".repeat(40));

        if (pnl.total !== undefined) {
          const icon = pnl.total >= 0 ? "🟢" : "🔴";
          console.log(`${icon} Total P&L: $${pnl.total.toFixed(2)}`);
        }

        if (pnl.byDay && pnl.byDay.length > 0) {
          console.log("\nBy day:");
          for (const day of pnl.byDay) {
            const icon = day.pnl >= 0 ? "+" : "";
            console.log(`  ${day.date}: ${icon}$${day.pnl.toFixed(2)}`);
          }
        }
      }
    } catch (error) {
      console.error("Error fetching P&L:", error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });
