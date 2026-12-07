CREATE TABLE IF NOT EXISTS statement_sources (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  statement_id BIGINT UNSIGNED NOT NULL,
  source_type ENUM('video','audio','transcript','document','article','social_post','press_release','archived_page','other') NOT NULL,
  url TEXT NOT NULL,
  publisher VARCHAR(255) NULL,
  publication_date DATE NULL,
  collected_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  archived_url TEXT NULL,
  notes TEXT NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_source_statement FOREIGN KEY (statement_id) REFERENCES statements(id),
  CONSTRAINT fk_source_creator FOREIGN KEY (created_by) REFERENCES admin_users(id),
  INDEX idx_source_statement (statement_id)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
