ALTER TABLE verification_reviews
  ADD COLUMN review_cycle INT UNSIGNED NOT NULL DEFAULT 0 AFTER statement_id,
  ADD INDEX idx_review_cycle_stage (statement_id, review_cycle, review_stage, created_at);
