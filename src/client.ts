import { TradescapeClient, loadConfig } from "tradescape-sdk";

let clientInstance: TradescapeClient | null = null;

export function getClient(): TradescapeClient {
  if (clientInstance) return clientInstance;

  const config = loadConfig();

  if (!config.token) {
    process.stderr.write(
      "Not authenticated. Run `ts login` to get started.\n",
    );
    process.exit(1);
  }

  clientInstance = new TradescapeClient({
    token: config.token,
    apiUrl: config.apiUrl,
    clientEncryptionKey: config.clientEncryptionKey,
  });

  return clientInstance;
}

/** A client built from an explicit token, for the login bootstrap. */
export function getClientWithToken(token: string): TradescapeClient {
  const config = loadConfig();
  return new TradescapeClient({
    token,
    apiUrl: config.apiUrl,
    clientEncryptionKey: config.clientEncryptionKey,
  });
}

export function resetClient(): void {
  clientInstance = null;
}
