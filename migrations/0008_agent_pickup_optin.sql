ALTER TABLE orders ADD COLUMN marketing_opt_in INTEGER NOT NULL DEFAULT 0;
UPDATE settings SET value = '0' WHERE key = 'shipping_sen';
INSERT OR IGNORE INTO settings (key, value) VALUES ('delivery_note', 'Free. Collect from our agent.');
