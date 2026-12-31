ALTER TABLE products ADD COLUMN colours TEXT NOT NULL DEFAULT '[]';
UPDATE products SET colours = '[{"name":"Burgundy","hex":"#591522","image":"/products/hoodie-front.webp"}]' WHERE id = 'prd_varsity_burgundy';
