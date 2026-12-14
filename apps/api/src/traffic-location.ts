import type { IncomingMessage } from "node:http";

export function clean(value: unknown, limit = 100) {
  return typeof value === "string"
    ? value
        .replace(/\p{Cc}/gu, "")
        .trim()
        .slice(0, limit)
    : "";
}

export function trafficLocation(req: Pick<IncomingMessage, "headers">, trustLocation: boolean) {
  const location = (name: string) => (trustLocation ? clean(req.headers[name]) : "");
  const code = location("cf-ipcountry").toUpperCase();
  return {
    country: /^[A-Z]{2}$/.test(code) && code !== "XX" ? code : "",
    region: location("cf-region") || location("cf-region-code"),
    city: location("cf-ipcity"),
  };
}
