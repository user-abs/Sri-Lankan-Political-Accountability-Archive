CREATE TABLE IF NOT EXISTS verification_reviews (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  statement_id BIGINT UNSIGNED NOT NULL,
  reviewer_id BIGINT UNSIGNED NOT NULL,
  review_stage ENUM('evidence','editorial') NOT NULL,
  source_assessment ENUM('not_reviewed','verified','disputed','insufficient_evidence') NOT NULL,
  factual_assessment ENUM('not_applicable','supported','disputed','misleading','false','insufficient_evidence','not_assessed') NOT NULL,
  decision ENUM('approved','changes_required','disputed','rejected') NOT NULL,
  notes TEXT NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_review_statement FOREIGN KEY (statement_id) REFERENCES statements(id),
  CONSTRAINT fk_review_reviewer FOREIGN KEY (reviewer_id) REFERENCES admin_users(id),
  INDEX idx_review_statement_stage (statement_id, review_stage, created_at)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
