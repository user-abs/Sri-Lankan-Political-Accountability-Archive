INSERT INTO statement_categories (slug, name)
VALUES
  ('economy', 'Economy'),
  ('education', 'Education'),
  ('security', 'Security'),
  ('taxation', 'Taxation'),
  ('health', 'Health'),
  ('environment', 'Environment'),
  ('foreign-policy', 'Foreign policy'),
  ('governance', 'Governance'),
  ('other', 'Other')
ON DUPLICATE KEY UPDATE name = VALUES(name);
