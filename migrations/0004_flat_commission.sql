INSERT OR IGNORE INTO settings (key, value) VALUES ('commission_per_unit_sen', '1000');
ALTER TABLE commissions ADD COLUMN per_unit_sen INTEGER;
