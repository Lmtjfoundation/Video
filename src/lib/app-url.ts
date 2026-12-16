/**
 * Vueio's public address. The server sets APP_URL (deploy/azure-app/install.sh writes APP_URL=https://$DOMAIN); this
 * live address is the fallback, so a link never points at the retired GhostPost host.
 */
export const DEFAULT_APP_URL = "https://vueio-app.eastus.cloudapp.azure.com";

/** The app's base URL, without a trailing slash. */
export function appUrl(): string {
  const u = (process.env.APP_URL || "").trim().replace(/\/+$/, "");
  return /^https?:\/\/[^\s/]+/i.test(u) ? u : DEFAULT_APP_URL;
}

/** The address people type, without https:// (shown in the watermark and on the end card). */
export function appHost(): string {
  try {
    return new URL(appUrl()).host;
  } catch {
    return new URL(DEFAULT_APP_URL).host;
  }
}
