import { Command } from "commander";
import {
  getApiUrl,
  getEncryptionKey,
  getToken,
  loadConfig,
  setApiUrl,
  setEncryptionKey,
  setToken,
  getConfigPath,
} from "../config.js";
import { printJson, info, run, fail } from "../output.js";

export const configCommand = new Command("config").description(
  "Manage CLI configuration",
);

configCommand
  .command("show")
  .description("Show current configuration")
  .option("--json", "Output as JSON")
  .action(
    run(async (options: { json?: boolean }) => {
      const config = loadConfig();
      const redacted = {
        path: getConfigPath(),
        apiUrl: config.apiUrl,
        token: config.token ? `***${config.token.slice(-8)}` : null,
        clientEncryptionKey: config.clientEncryptionKey ? "(set)" : null,
      };

      if (options.json) return printJson(redacted);
      info(`Config:   ${redacted.path}`);
      info(`API URL:  ${redacted.apiUrl}`);
      info(`Token:    ${redacted.token ?? "(not set)"}`);
      info(`Enc key:  ${redacted.clientEncryptionKey ?? "(not set)"}`);
    }),
  );

configCommand
  .command("set-token <token>")
  .description("Set the API key or JWT directly (prefer `ts login`)")
  .action(
    run(async (token: string) => {
      setToken(token);
      info("Token saved.");
    }),
  );

configCommand
  .command("set-url <url>")
  .description("Set the API URL")
  .action(
    run(async (url: string) => {
      setApiUrl(url);
      info(`API URL set to ${url}`);
    }),
  );

configCommand
  .command("set-encryption-key <key>")
  .description("Set the shared client encryption key (NEXT_PUBLIC_CLIENT_ENCRYPTION_KEY)")
  .action(
    run(async (key: string) => {
      setEncryptionKey(key);
      info("Client encryption key saved. Exchange-credential calls will work now.");
    }),
  );

configCommand
  .command("get-token")
  .description("Print the stored token (for debugging)")
  .action(
    run(async () => {
      const token = getToken();
      if (!token) fail("No token set. Run `ts login`.");
      process.stdout.write(`${token}\n`);
    }),
  );

configCommand
  .command("get-url")
  .description("Print the API URL")
  .action(
    run(async () => {
      process.stdout.write(`${getApiUrl()}\n`);
    }),
  );

configCommand
  .command("get-encryption-key")
  .description("Print the stored client encryption key")
  .action(
    run(async () => {
      const key = getEncryptionKey();
      if (!key) fail("No client encryption key set.");
      process.stdout.write(`${key}\n`);
    }),
  );
