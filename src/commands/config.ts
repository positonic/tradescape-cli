import { Command } from "commander";
import { getApiUrl, getToken, loadConfig, setApiUrl, setToken } from "../config.js";

export const configCommand = new Command("config")
  .description("Manage CLI configuration");

configCommand
  .command("show")
  .description("Show current configuration")
  .action(() => {
    const config = loadConfig();
    console.log("Current configuration:");
    console.log(`  API URL: ${config.apiUrl}`);
    console.log(`  Token: ${config.token ? "***" + config.token.slice(-8) : "(not set)"}`);
  });

configCommand
  .command("set-token <token>")
  .description("Set the authentication token")
  .action((token: string) => {
    setToken(token);
    console.log("✓ Token saved");
  });

configCommand
  .command("set-url <url>")
  .description("Set the API URL")
  .action((url: string) => {
    setApiUrl(url);
    console.log(`✓ API URL set to: ${url}`);
  });

configCommand
  .command("get-token")
  .description("Get the current token (for debugging)")
  .action(() => {
    const token = getToken();
    if (token) {
      console.log(token);
    } else {
      console.error("No token set. Use 'ts config set-token <token>' to set one.");
      process.exit(1);
    }
  });

configCommand
  .command("get-url")
  .description("Get the current API URL")
  .action(() => {
    console.log(getApiUrl());
  });
