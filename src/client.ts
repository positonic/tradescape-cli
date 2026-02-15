import { TradescapeClient, loadConfig } from "tradescape-sdk";

let clientInstance: TradescapeClient | null = null;

export function getClient(): TradescapeClient {
  if (clientInstance) return clientInstance;

  const config = loadConfig();

  if (!config.token) {
    console.error("No token configured. Run: ts config set-token <token>");
    process.exit(1);
  }

  clientInstance = new TradescapeClient({
    token: config.token,
    apiUrl: config.apiUrl,
  });

  return clientInstance;
}

export function resetClient(): void {
  clientInstance = null;
}
