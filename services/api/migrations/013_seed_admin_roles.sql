INSERT INTO admin_roles (name, permissions_json)
VALUES
  ('Researcher', JSON_ARRAY('politicians:write', 'statements:write')),
  ('Verifier', JSON_ARRAY('statements:evidence_review')),
  ('Editor', JSON_ARRAY('statements:editorial_review')),
  ('Chief Editor', JSON_ARRAY('statements:publish', 'audit:read', 'politicians:write', 'statements:write', 'statements:evidence_review', 'statements:editorial_review')),
  ('Super Administrator', JSON_ARRAY('admins:manage', 'politicians:write', 'statements:write', 'statements:evidence_review', 'statements:editorial_review', 'statements:publish', 'audit:read'))
ON DUPLICATE KEY UPDATE permissions_json = VALUES(permissions_json);
