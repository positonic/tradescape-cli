import { Command } from "commander";
import { getClient } from "../client.js";

function getTodayDate(): string {
  const now = new Date();
  return now.toISOString().split("T")[0]!;
}

function formatCurrency(value: number): string {
  const prefix = value >= 0 ? "+" : "";
  return `${prefix}$${value.toFixed(2)}`;
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

export const dailyCommand = new Command("daily")
  .description("Daily trading summaries and reports");

dailyCommand
  .command("summary")
  .description("Get trading summary for a day")
  .option("-d, --date <date>", "Date (YYYY-MM-DD), defaults to today")
  .option("--json", "Output as JSON")
  .action(async (options) => {
    try {
      const client = getClient();
      const date = options.date || getTodayDate();
      
      const summary = await client.daily.summary({ date });

      if (options.json) {
        console.log(JSON.stringify(summary, null, 2));
        return;
      }

      const { stats, pairBreakdowns, positions } = summary;

      // Header
      console.log(`\n📊 Daily Summary — ${summary.date}`);
      console.log("─".repeat(50));

      // P&L headline
      const pnlIcon = stats.netPnL >= 0 ? "🟢" : "🔴";
      console.log(`\n${pnlIcon} Net P&L: ${formatCurrency(stats.netPnL)}`);

      // Core stats
      console.log(`\n📈 Activity`);
      console.log(`   Trades: ${stats.totalTrades}  |  Orders: ${stats.totalOrders}`);
      console.log(`   Volume: $${stats.totalVolume.toFixed(2)}`);
      console.log(`   Pairs traded: ${stats.uniquePairs}`);

      // Win/Loss
      if (stats.winCount + stats.lossCount > 0) {
        console.log(`\n🎯 Performance`);
        console.log(`   Wins: ${stats.winCount}  |  Losses: ${stats.lossCount}  |  Win rate: ${formatPercent(stats.winRate)}`);
        if (stats.largestWin > 0) {
          console.log(`   Largest win: ${formatCurrency(stats.largestWin)}`);
        }
        if (stats.largestLoss < 0) {
          console.log(`   Largest loss: ${formatCurrency(stats.largestLoss)}`);
        }
      }

      // Fees
      if (stats.totalFees > 0) {
        console.log(`\n💸 Fees: $${stats.totalFees.toFixed(2)}`);
      }

      // Pair breakdowns (top 5)
      if (pairBreakdowns.length > 0) {
        console.log(`\n📋 By Pair (top ${Math.min(5, pairBreakdowns.length)})`);
        for (const p of pairBreakdowns.slice(0, 5)) {
          const icon = p.netPnL >= 0 ? "🟢" : "🔴";
          console.log(`   ${icon} ${p.pair}: ${formatCurrency(p.netPnL)} (${p.orderCount} orders)`);
        }
      }

      // Positions
      const opened = positions.opened?.length || 0;
      const closed = positions.closed?.length || 0;
      if (opened > 0 || closed > 0) {
        console.log(`\n📦 Positions`);
        console.log(`   Opened: ${opened}  |  Closed: ${closed}`);
      }

      // Navigation hints
      const nav: string[] = [];
      if (summary.hasPreviousDay) nav.push("← prev day");
      if (summary.hasNextDay) nav.push("next day →");
      if (nav.length > 0) {
        console.log(`\n${nav.join("  |  ")}`);
      }

      console.log("");
    } catch (error) {
      console.error("Error fetching summary:", error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

dailyCommand
  .command("week")
  .description("Show summary for the past 7 days")
  .option("--json", "Output as JSON")
  .action(async (options) => {
    try {
      const client = getClient();
      const results: Array<{ date: string; netPnL: number; trades: number; winRate: number }> = [];

      // Fetch last 7 days
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const date = d.toISOString().split("T")[0]!;

        try {
          const summary = await client.daily.summary({ date });
          results.push({
            date,
            netPnL: summary.stats.netPnL,
            trades: summary.stats.totalTrades,
            winRate: summary.stats.winRate,
          });
        } catch {
          // Day might have no data
          results.push({ date, netPnL: 0, trades: 0, winRate: 0 });
        }
      }

      if (options.json) {
        console.log(JSON.stringify(results, null, 2));
        return;
      }

      console.log("\n📅 Weekly Summary");
      console.log("─".repeat(50));

      let totalPnL = 0;
      for (const day of results) {
        totalPnL += day.netPnL;
        const icon = day.netPnL >= 0 ? "🟢" : "🔴";
        const pnl = formatCurrency(day.netPnL);
        const trades = day.trades > 0 ? `${day.trades} trades` : "no trades";
        console.log(`${day.date}  ${icon} ${pnl.padStart(12)}  (${trades})`);
      }

      console.log("─".repeat(50));
      const totalIcon = totalPnL >= 0 ? "🟢" : "🔴";
      console.log(`Total       ${totalIcon} ${formatCurrency(totalPnL).padStart(12)}`);
      console.log("");
    } catch (error) {
      console.error("Error fetching weekly summary:", error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });
