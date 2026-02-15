import { Command } from "commander";
import { getClient } from "../client.js";
import type { Trade, Position } from "tradescape-sdk";

export const tradesCommand = new Command("trades")
  .description("Manage trades and positions");

tradesCommand
  .command("list")
  .description("List recent trades")
  .option("-e, --exchange <exchange>", "Filter by exchange")
  .option("-p, --pair <symbol>", "Filter by pair symbol")
  .option("-l, --limit <number>", "Limit results", "20")
  .option("--json", "Output as JSON")
  .action(async (options) => {
    try {
      const client = getClient();
      const trades = await client.trades.list({
        exchange: options.exchange,
        pair: options.pair,
        limit: parseInt(options.limit),
      });

      if (options.json) {
        console.log(JSON.stringify(trades, null, 2));
      } else {
        if (!trades || trades.length === 0) {
          console.log("No trades found.");
          return;
        }

        console.log(`\nFound ${trades.length} trade(s):\n`);
        for (const trade of trades) {
          printTrade(trade);
        }
      }
    } catch (error) {
      console.error("Error fetching trades:", error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

tradesCommand
  .command("sync")
  .description("Sync trades from exchange")
  .requiredOption("-e, --exchange <exchange>", "Exchange to sync from (binance, kraken, bybit, hyperliquid)")
  .option("--since <date>", "Sync trades since date (ISO format)")
  .action(async (options) => {
    try {
      const client = getClient();
      console.log(`Syncing trades from ${options.exchange}...`);

      const result = await client.trades.sync({
        exchange: options.exchange,
        since: options.since ? new Date(options.since) : undefined,
      });

      console.log(`✓ Synced ${result.count} trades`);
    } catch (error) {
      console.error("Error syncing trades:", error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

tradesCommand
  .command("positions")
  .description("List open positions")
  .option("-e, --exchange <exchange>", "Filter by exchange")
  .option("--json", "Output as JSON")
  .action(async (options) => {
    try {
      const client = getClient();
      const positions = await client.trades.positions(options.exchange);

      if (options.json) {
        console.log(JSON.stringify(positions, null, 2));
      } else {
        if (!positions || positions.length === 0) {
          console.log("No open positions.");
          return;
        }

        console.log(`\nOpen positions:\n`);
        for (const pos of positions) {
          printPosition(pos);
        }
      }
    } catch (error) {
      console.error("Error fetching positions:", error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

function printTrade(trade: Trade): void {
  const side = trade.side === "buy" ? "🟢 BUY" : "🔴 SELL";
  const cost = trade.cost || trade.price * trade.amount;
  console.log(`${side} ${trade.symbol} @ $${trade.price}`);
  console.log(`   Amount: ${trade.amount} | Total: $${cost.toFixed(2)}`);
  console.log(`   ${new Date(trade.timestamp).toLocaleString()}`);
  console.log();
}

function printPosition(pos: Position): void {
  const pnlIcon = (pos.unrealizedPnl ?? 0) >= 0 ? "🟢" : "🔴";
  console.log(`${pos.symbol} - ${pos.side?.toUpperCase() || "?"}`);
  console.log(`   Size: ${pos.contracts} | Entry: $${pos.entryPrice}`);
  console.log(`   ${pnlIcon} PnL: $${pos.unrealizedPnl?.toFixed(2) || "N/A"}`);
  console.log();
}
