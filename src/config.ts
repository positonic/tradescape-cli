// Re-export from SDK for backward compatibility
export {
  loadConfig,
  saveConfig,
  clearConfig,
  isAuthenticated,
  getConfigPath,
} from "tradescape-sdk";

import { loadConfig, saveConfig } from "tradescape-sdk";

export function getToken(): string | undefined {
  return loadConfig().token;
}

export function setToken(token: string): void {
  const config = loadConfig();
  config.token = token;
  saveConfig(config);
}

export function getApiUrl(): string {
  return loadConfig().apiUrl;
}

export function setApiUrl(url: string): void {
  const config = loadConfig();
  config.apiUrl = url;
  saveConfig(config);
}
