import { Command } from "commander";
import {
  loadKeys,
  upsertKey,
  removeKey,
  clearKeys,
  describeKey,
  missingFieldsFor,
  isSupportedExchange,
  SUPPORTED_EXCHANGES,
  type ExchangeKey,
} from "tradescape-sdk";
import { getEncryptionKey } from "../config.js";
import { printJson, info, run, fail, prompt } from "../output.js";

/**
 * Exchange credentials, stored locally.
 *
 * The web app keeps these in browser localStorage; the CLI keeps them in
 * ~/.tradescape/keys.json, AES-encrypted with the same shared client key. They
 * are sent to the server only for trade sync, live data and snapshots, and are
 * re-encrypted per request with a timestamp the server checks.
 */
export const keysCommand = new Command("keys").description(
  "Manage exchange API credentials stored on this machine",
);

function requireEncryptionKey(): string {
  const key = getEncryptionKey();
  if (!key) {
    fail(
      "No client encryption key configured.\n" +
        "  It must match the server's NEXT_PUBLIC_CLIENT_ENCRYPTION_KEY.\n" +
        "  Set it with: ts config set-encryption-key <key>",
    );
  }
  return key;
}

keysCommand
  .command("list")
  .description("List stored exchange credentials (redacted)")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: { json?: boolean }) => {
      const keys = loadKeys(requireEncryptionKey());

      if (options.json) {
        // Never emit secrets, even under --json.
        return printJson(
          keys.map((k) => ({
            exchange: k.exchange,
            hasApiKey: !!k.apiKey,
            hasSecret: !!k.apiSecret,
            hasPassphrase: !!k.passphrase,
            walletAddress: k.walletAddress ? "(set)" : undefined,
            sandbox: k.sandbox ?? false,
          })),
        );
      }

      if (keys.length === 0) {
        return info("No exchange credentials stored. Add one: ts keys add <exchange>");
      }
      for (const key of keys) info(describeKey(key));
    }),
  );

keysCommand
  .command("add <exchange>")
  .description(`Add or replace credentials (${Object.keys(SUPPORTED_EXCHANGES).join(", ")})`)
  .option("-k, --api-key <key>", "API key")
  .option("-s, --api-secret <secret>", "API secret")
  .option("-p, --passphrase <passphrase>", "Passphrase (coinbase, kucoin, okx)")
  .option("-w, --wallet <address>", "Wallet address (hyperliquid)")
  .option("--sandbox", "Use the exchange's sandbox")
  .action(
    run(async (exchange: string, options: {
      apiKey?: string;
      apiSecret?: string;
      passphrase?: string;
      wallet?: string;
      sandbox?: boolean;
    }) => {
      const name = exchange.toLowerCase();
      if (!isSupportedExchange(name)) {
        fail(
          `Unsupported exchange "${exchange}". Supported: ${Object.keys(
            SUPPORTED_EXCHANGES,
          ).join(", ")}`,
        );
      }

      const encryptionKey = requireEncryptionKey();
      const required: readonly string[] = SUPPORTED_EXCHANGES[name];

      const key: ExchangeKey = {
        exchange: name,
        apiKey: options.apiKey ?? "",
        apiSecret: options.apiSecret ?? "",
        passphrase: options.passphrase,
        walletAddress: options.wallet,
        sandbox: options.sandbox,
      };

      // Prompt for anything this exchange needs that was not passed as a flag,
      // so secrets stay out of shell history when the user prefers that.
      for (const field of required) {
        if (key[field as keyof ExchangeKey]) continue;
        const value = await prompt(`${name} ${field}: `);
        if (!value) fail(`${field} is required for ${name}.`);
        (key as unknown as Record<string, unknown>)[field] = value;
      }

      const missing = missingFieldsFor(key);
      if (missing.length > 0) {
        fail(`Missing required field(s) for ${name}: ${missing.join(", ")}`);
      }

      upsertKey(key, encryptionKey);
      info(`Stored credentials for ${name}.`);
      info("Encrypted at rest, but the decryption key sits beside it — treat this machine as trusted.");
    }),
  );

keysCommand
  .command("remove <exchange>")
  .description("Remove one exchange's credentials")
  .action(
    run(async (exchange: string) => {
      const remaining = removeKey(exchange, requireEncryptionKey());
      info(`Removed ${exchange}. ${remaining.length} remaining.`);
    }),
  );

keysCommand
  .command("clear")
  .description("Remove all stored exchange credentials")
  .action(
    run(async () => {
      clearKeys();
      info("Cleared all stored exchange credentials.");
    }),
  );
