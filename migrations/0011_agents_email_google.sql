ALTER TABLE affiliates ADD COLUMN share_contact INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN agent_affiliate_id TEXT;
ALTER TABLE orders ADD COLUMN confirm_email_at INTEGER;
ALTER TABLE orders ADD COLUMN arrived_email_at INTEGER;
ALTER TABLE users ADD COLUMN google_sub TEXT;
INSERT OR IGNORE INTO settings (key, value) VALUES ('default_agent_code', '');
INSERT OR IGNORE INTO settings (key, value) VALUES ('social_proof_enabled', '1');
ALTER TABLE orders ADD COLUMN delivery_method TEXT NOT NULL DEFAULT 'agent';
INSERT OR IGNORE INTO settings (key, value) VALUES ('postage_sen', '1000');
