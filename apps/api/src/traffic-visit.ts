import { getPrismaClient } from "@i-remember/database";
import { isIP } from "node:net";
import { trafficLocation } from "./traffic-location.js";
import { ApiError } from "./errors.js";
import { readJson, type RequestContext } from "./http.js";
import {
  assertRateLimit,
  assertSafeWriteOrigin,
  requestClientAddress,
  trustedProxy,
} from "./request-security.js";

export function validTrafficId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  );
}
const actions = [
  "entry",
  "reload",
  "resume",
  "history",
  "search",
  "link",
  "galaxy",
  "menu",
  "swipe",
  "arrow",
  "keyboard",
  "close",
];
const integer = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 2147483647;

export async function recordVisit({ req, res }: RequestContext) {
  if (process.env.I_REMEMBER_TRAFFIC === "false") throw new ApiError(404, "Not found");
  assertSafeWriteOrigin(req);
  assertRateLimit(res, {
    bucket: "visit",
    identity: requestClientAddress(req),
    limit: 3000,
    windowMs: 60000,
  });
  const { id, sessionId, documentId, path, action, offset, visibleMs } = await readJson(req, {
    maxBytes: 1024,
  });
  if (
    !validTrafficId(id) ||
    !validTrafficId(documentId) ||
    !validTrafficId(sessionId) ||
    typeof action !== "string" ||
    !actions.includes(action) ||
    typeof path !== "string" ||
    !/^\/(?:(?:(?:en|fr|zh)(?:\/legal)?|legal)|memory\/[A-Za-z][A-Za-z0-9-]{3,31})?$/.test(path) ||
    !integer(offset) ||
    !integer(visibleMs)
  ) {
    throw new ApiError(400, "Invalid visit", "invalid_visit");
  }
  assertRateLimit(res, {
    bucket: "visit-document",
    identity: documentId,
    limit: 120,
    windowMs: 60000,
  });
  const db = getPrismaClient();
  // The initial HTML may have been fetched by a privacy proxy. Use the
  // first timing POST for this step, never fields from the JSON payload.
  const forwarded = trustedProxy(req);
  const cf = forwarded && req.headers["x-forwarded-traffic-ip"];
  const trusted = typeof cf === "string" && isIP(cf) !== 0;
  const address = trusted ? cf : forwarded ? requestClientAddress(req) : "";
  const ip = isIP(address) ? address : null;
  const { country, region, city } = trafficLocation(req, trusted);
  // Require the opaque key issued with an actual successful HTML request.
  // An older keepalive request must never overwrite a newer duration.
  const write = () => db.$executeRaw`
    INSERT INTO traffic_visits (id,document_id,session_id,path,action,at,visible_ms,updated_at,ip,country,region,city)
    SELECT ${id}::uuid,e.document_id,${sessionId}::uuid,${path},${action},
      LEAST(now(),e.at + ${offset}::int * interval '1 millisecond'),
      LEAST(${visibleMs}::int, GREATEST(0, EXTRACT(EPOCH FROM (now()-e.at))*1000 - ${offset}::int + 1000)::bigint), now(),
      ${ip}::inet, ${ip && country}, ${ip && region}, ${ip && city}
    FROM traffic_events e
    WHERE e.document_id=${documentId}::uuid AND e.kind='page' AND e.status=200
    ON CONFLICT (id) DO UPDATE SET
      visible_ms=GREATEST(traffic_visits.visible_ms, EXCLUDED.visible_ms), updated_at=now()
    WHERE traffic_visits.document_id=EXCLUDED.document_id AND traffic_visits.session_id=EXCLUDED.session_id
  `;
  if (!(await write()) && offset < 1000) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    await write();
  }
  return { success: true };
}
