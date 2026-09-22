#!/usr/bin/env node

import { Command } from "commander";
import { configCommand } from "./commands/config.js";
import { authCommand, loginCommand, logoutCommand, whoamiCommand } from "./commands/auth.js";
import { keysCommand } from "./commands/keys.js";
import { alertsCommand } from "./commands/alerts.js";
import { setupsCommand } from "./commands/setups.js";
import { tradesCommand } from "./commands/trades.js";
import {
  agentsCommand,
  dailyCommand,
  liveCommand,
  pairsCommand,
  portfolioCommand,
  sourcesCommand,
  transcriptionCommand,
  videoCommand,
} from "./commands/misc.js";
import { isAuthenticated, loadConfig } from "tradescape-sdk";
import { getClient } from "./client.js";
import { printJson, info, run } from "./output.js";

const program = new Command();

program
  .name("ts")
  .description("Tradescape CLI — setups, alerts, trades and agents")
  .version("0.2.0");

program.addCommand(loginCommand);
program.addCommand(logoutCommand);
program.addCommand(whoamiCommand);
program.addCommand(authCommand);
program.addCommand(configCommand);
program.addCommand(keysCommand);
program.addCommand(alertsCommand);
program.addCommand(setupsCommand);
program.addCommand(tradesCommand);
program.addCommand(pairsCommand);
program.addCommand(dailyCommand);
program.addCommand(portfolioCommand);
program.addCommand(sourcesCommand);
program.addCommand(liveCommand);
program.addCommand(agentsCommand);
program.addCommand(videoCommand);
program.addCommand(transcriptionCommand);

program
  .command("status")
  .description("Check connection and auth status")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: { json?: boolean }) => {
      const config = loadConfig();

      if (!isAuthenticated()) {
        if (options.json) {
          printJson({ authenticated: false, apiUrl: config.apiUrl });
        } else {
          info("Not authenticated. Run `ts login`.");
        }
        process.exit(1);
      }

      const me = await getClient().apiKeys.whoami();

      const status = {
        authenticated: true,
        apiUrl: config.apiUrl,
        user: me,
        credential: config.token?.startsWith("ts_live_") ? "api-key" : "jwt",
        exchangeKeysConfigured: !!config.clientEncryptionKey,
      };

      if (options.json) return printJson(status);

      info(`Connected to ${status.apiUrl}`);
      info(`Signed in as ${me.email ?? me.name ?? me.id} (${status.credential})`);
      if (!status.exchangeKeysConfigured) {
        info("No client encryption key set — trade sync and live data are unavailable.");
      }
    }),
  );

program.on("command:*", () => {
  process.stderr.write(`Unknown command: ${program.args.join(" ")}\n`);
  process.stderr.write("Run 'ts --help' to see available commands.\n");
  process.exit(1);
});

program.parseAsync().catch((error: unknown) => {
  process.stderr.write(
    `Error: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exit(1);
});
