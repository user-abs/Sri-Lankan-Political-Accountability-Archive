CREATE TABLE IF NOT EXISTS politician_party_history (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  politician_id BIGINT UNSIGNED NOT NULL,
  party_id BIGINT UNSIGNED NOT NULL,
  start_date DATE NULL,
  end_date DATE NULL,
  is_current BOOLEAN NOT NULL DEFAULT FALSE,
  source_url TEXT NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_party_history_politician FOREIGN KEY (politician_id) REFERENCES politicians(id),
  CONSTRAINT fk_party_history_party FOREIGN KEY (party_id) REFERENCES political_parties(id),
  INDEX idx_party_history_politician_dates (politician_id, start_date, end_date),
  INDEX idx_party_history_party (party_id, politician_id)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
