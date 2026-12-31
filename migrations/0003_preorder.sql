INSERT OR IGNORE INTO settings (key, value) VALUES
  ('preorder_enabled', '1'),
  ('preorder_target', '500'),
  ('preorder_close_at', '1800633599000'),
  ('preorder_delivery_text', 'To be confirmed');

UPDATE products SET price_sen = 9700, compare_at_sen = 15900 WHERE id = 'prd_varsity_burgundy';
