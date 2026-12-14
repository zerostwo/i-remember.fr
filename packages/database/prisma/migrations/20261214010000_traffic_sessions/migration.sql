ALTER TABLE traffic_events ADD COLUMN document_id UUID, ADD COLUMN visit_id UUID;
CREATE UNIQUE INDEX traffic_events_document_id_key ON traffic_events(document_id);

CREATE TABLE traffic_visits (
  id UUID PRIMARY KEY,
  document_id UUID NOT NULL REFERENCES traffic_events(document_id) ON UPDATE CASCADE ON DELETE CASCADE,
  session_id UUID NOT NULL,
  path TEXT NOT NULL,
  action TEXT NOT NULL,
  at TIMESTAMPTZ(3) NOT NULL,
  visible_ms INTEGER NOT NULL CHECK (visible_ms >= 0),
  updated_at TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX traffic_visits_session_id_at_idx ON traffic_visits(session_id, at);
CREATE INDEX traffic_visits_document_id_idx ON traffic_visits(document_id);
CREATE INDEX traffic_visits_at_idx ON traffic_visits(at);
