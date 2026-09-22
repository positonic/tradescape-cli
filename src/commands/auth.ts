import { Command } from "commander";
import { getClient, getClientWithToken, resetClient } from "../client.js";
import { setToken, getApiUrl } from "../config.js";
import { clearConfig, getConfigPath } from "tradescape-sdk";
import { printJson, info, run, fail, table, prompt } from "../output.js";

/**
 * `ts login` exchanges whatever credential you can get from the browser for a
 * durable `ts_live_` API key, then stores that instead.
 *
 * Paste a short-lived JWT (from POST /api/auth/extension-token) and the CLI
 * mints a key with it — the JWT expires in 7 days, the key does not. Paste a
 * key you already have and it is simply verified and saved.
 */
export const loginCommand = new Command("login")
  .description("Authenticate this machine")
  .argument("[token]", "A ts_live_ API key, or a JWT to exchange for one")
  .option("-n, --name <name>", "Name for the created key", "CLI")
  .option(
    "--expires <period>",
    "Key lifetime: 30d, 90d, 1y or never",
    "never",
  )
  .option("--json", "Output as JSON")
  .action(
    run(async (...args: unknown[]) => {
      const [tokenArg, options] = args as [
        string | undefined,
        { name: string; expires: string; json?: boolean },
      ];

      const token =
        tokenArg ??
        (await prompt(
          `Paste an API key or JWT for ${getApiUrl()}\n` +
            "(get one at <your-app>/tokens, or from POST /api/auth/extension-token)\n> ",
        ));

      if (!token) fail("No token provided.");

      const client = getClientWithToken(token);

      if (token.startsWith("ts_live_")) {
        const me = await client.apiKeys.whoami();
        setToken(token);
        resetClient();

        if (options.json) return printJson({ ok: true, user: me, minted: false });
        info(`Signed in as ${me.email ?? me.name ?? me.id}`);
        return;
      }

      // A JWT: verify it, then trade it for a durable key.
      const me = await client.apiKeys.whoami();
      info(`Verified as ${me.email ?? me.name ?? me.id} — creating an API key…`);

      const expiresIn = options.expires as "30d" | "90d" | "1y" | "never";
      if (!["30d", "90d", "1y", "never"].includes(expiresIn)) {
        fail(`--expires must be one of 30d, 90d, 1y, never (got "${expiresIn}").`);
      }

      const created = await client.apiKeys.create({
        name: options.name,
        expiresIn,
      });

      setToken(created.key);
      resetClient();

      if (options.json) {
        return printJson({ ok: true, user: me, minted: true, key: created });
      }
      info(`Created key "${created.name}" (${created.prefix})`);
      info(`Saved to ${getConfigPath()}`);
      info("The plaintext key is not stored anywhere else — it lives only in your config.");
    }),
  );

export const logoutCommand = new Command("logout")
  .description("Remove stored credentials from this machine")
  .option("--revoke", "Also revoke the key server-side (needs its id)")
  .action(
    run(async (...args: unknown[]) => {
      const [options] = args as [{ revoke?: boolean }];

      if (options.revoke) {
        info(
          "Revoking needs a key id — run `ts auth keys list` then `ts auth keys revoke <id>`.",
        );
      }

      clearConfig();
      resetClient();
      info("Signed out. Local config removed.");
    }),
  );

export const whoamiCommand = new Command("whoami")
  .description("Show the authenticated user")
  .option("--json", "Output as JSON")
  .action(
    run(async (...args: unknown[]) => {
      const [options] = args as [{ json?: boolean }];
      const me = await getClient().apiKeys.whoami();

      if (options.json) return printJson(me);
      info(`${me.name ?? "(no name)"} <${me.email ?? "no email"}>`);
      info(`id: ${me.id}`);
    }),
  );

export const authCommand = new Command("auth").description(
  "Manage authentication and API keys",
);

const keysCommand = new Command("keys").description("Manage API keys");

keysCommand
  .command("list")
  .description("List your API keys")
  .option("--json", "Output as JSON")
  .action(
    run(async (...args: unknown[]) => {
      const [options] = args as [{ json?: boolean }];
      const keys = await getClient().apiKeys.list();

      if (options.json) return printJson(keys);
      if (keys.length === 0) return info("No API keys.");

      table(
        keys.map((k) => ({
          id: k.id,
          name: k.name,
          key: k.masked,
          status: k.revokedAt
            ? "revoked"
            : k.expiresAt && new Date(k.expiresAt) < new Date()
              ? "expired"
              : "active",
          "last used": k.lastUsedAt
            ? new Date(k.lastUsedAt).toISOString().split("T")[0]!
            : "never",
        })),
        ["id", "name", "key", "status", "last used"],
      );
    }),
  );

keysCommand
  .command("create")
  .description("Create a new API key")
  .option("-n, --name <name>", "Key name", "CLI")
  .option("--expires <period>", "30d, 90d, 1y or never", "never")
  .option("--json", "Output as JSON")
  .action(
    run(async (...args: unknown[]) => {
      const [options] = args as [
        { name: string; expires: string; json?: boolean },
      ];

      const created = await getClient().apiKeys.create({
        name: options.name,
        expiresIn: options.expires as "30d" | "90d" | "1y" | "never",
      });

      if (options.json) return printJson(created);
      process.stdout.write(`${created.key}\n`);
      info("Shown once — store it now. It cannot be retrieved again.");
    }),
  );

keysCommand
  .command("revoke <id>")
  .description("Revoke an API key")
  .option("--json", "Output as JSON")
  .action(
    run(async (...args: unknown[]) => {
      const [id, options] = args as [string, { json?: boolean }];
      const result = await getClient().apiKeys.revoke(id);

      if (options.json) return printJson(result);
      info(`Revoked ${result.id}`);
    }),
  );

authCommand.addCommand(keysCommand);
authCommand.addCommand(new Command("whoami").description("Show the authenticated user").action(
  run(async () => {
    const me = await getClient().apiKeys.whoami();
    info(`${me.name ?? "(no name)"} <${me.email ?? "no email"}> (${me.id})`);
  }),
));
