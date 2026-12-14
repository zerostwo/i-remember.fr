CREATE TABLE "traffic_events" (
  "id" BIGSERIAL PRIMARY KEY,
  "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "kind" TEXT NOT NULL,
  "method" TEXT NOT NULL,
  "path" TEXT NOT NULL,
  "status" INTEGER NOT NULL,
  "ip" INET NOT NULL,
  "country" TEXT NOT NULL,
  "region" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "referrer" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "medium" TEXT NOT NULL,
  "campaign" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "agent" TEXT NOT NULL,
  "device" TEXT NOT NULL,
  "browser" TEXT NOT NULL,
  "os" TEXT NOT NULL,
  "user_agent" TEXT NOT NULL
);
CREATE INDEX "traffic_events_at_id_idx" ON "traffic_events" ("at", "id");
CREATE INDEX "traffic_events_ip_at_idx" ON "traffic_events" ("ip", "at");
