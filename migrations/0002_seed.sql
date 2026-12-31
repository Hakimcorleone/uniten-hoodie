INSERT INTO settings (key, value) VALUES
  ('commission_rate_bp', '1000'),
  ('shipping_sen', '800'),
  ('free_shipping_min_sen', '20000'),
  ('referral_days', '30');

INSERT INTO products (id, slug, name, tagline, description, price_sen, compare_at_sen, images, sizes, details, colour_name, colour_hex, active, sort, created_at) VALUES
  ('prd_varsity_burgundy', 'uniten-varsity-hoodie', 'UNITEN Varsity Hoodie', 'Burgundy. Ivory arch. Built for campus.',
   'Our signature varsity hoodie in deep burgundy with a solid ivory UNITEN arch across the chest. Heavyweight cotton/poly fleece, relaxed unisex fit, and a clean plain back.',
   8900, 11900,
   '["/products/hoodie-front.webp","/products/hoodie-back.webp","/products/hoodie-front.jpg"]',
   '["XS","S","M","L","XL","2XL"]',
   '[["Fabric","Cotton/poly blend, 280–320 GSM"],["Fit","Relaxed, unisex"],["Artwork","Solid ivory embroidery or appliqué"],["Back","Plain, no artwork"],["Colour","Burgundy #591522 / Ivory #F1E4C8"]]',
   'Burgundy', '#591522', 1, 1, 1767139200000);
