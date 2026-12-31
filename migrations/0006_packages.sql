ALTER TABLE order_items ADD COLUMN pieces INTEGER NOT NULL DEFAULT 1;
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('packages', '[{"id":"solo","name":"Solo","pieces":1,"price_sen":9700},{"id":"duo","name":"Duo","pieces":2,"price_sen":18500},{"id":"squad","name":"Squad","pieces":5,"price_sen":44000}]');
