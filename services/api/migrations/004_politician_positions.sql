CREATE TABLE IF NOT EXISTS politician_positions (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  politician_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(255) NOT NULL,
  title_si VARCHAR(255) NULL,
  title_ta VARCHAR(255) NULL,
  constituency VARCHAR(255) NULL,
  start_date DATE NULL,
  end_date DATE NULL,
  is_current BOOLEAN NOT NULL DEFAULT FALSE,
  source_url TEXT NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_position_politician FOREIGN KEY (politician_id) REFERENCES politicians(id),
  INDEX idx_position_politician_dates (politician_id, start_date, end_date)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
