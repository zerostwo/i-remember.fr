-- Older visits can still be attributed through a matching memory open.
ALTER TABLE traffic_visits
  ADD COLUMN ip INET,
  ADD COLUMN country TEXT,
  ADD COLUMN region TEXT,
  ADD COLUMN city TEXT;
