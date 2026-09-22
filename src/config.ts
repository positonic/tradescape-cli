// Re-export from SDK for backward compatibility
export {
  loadConfig,
  saveConfig,
  clearConfig,
  isAuthenticated,
  getConfigPath,
  getConfigDir,
} from "tradescape-sdk";

import { loadConfig, saveConfig } from "tradescape-sdk";

export function getToken(): string | undefined {
  return loadConfig().token;
}

export function setToken(token: string): void {
  saveConfig({ ...loadConfig(), token });
}

export function getApiUrl(): string {
  return loadConfig().apiUrl;
}

export function setApiUrl(apiUrl: string): void {
  saveConfig({ ...loadConfig(), apiUrl });
}

export function getEncryptionKey(): string | undefined {
  return loadConfig().clientEncryptionKey;
}

export function setEncryptionKey(clientEncryptionKey: string): void {
  saveConfig({ ...loadConfig(), clientEncryptionKey });
}
