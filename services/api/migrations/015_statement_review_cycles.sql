ALTER TABLE statements
  ADD COLUMN review_cycle INT UNSIGNED NOT NULL DEFAULT 0 AFTER publication_status,
  ADD COLUMN submitted_at TIMESTAMP(6) NULL AFTER review_cycle;
