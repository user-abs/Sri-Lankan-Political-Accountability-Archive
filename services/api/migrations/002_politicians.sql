CREATE TABLE IF NOT EXISTS politicians (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  public_id CHAR(26) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  full_name_si VARCHAR(255) NULL,
  full_name_ta VARCHAR(255) NULL,
  photograph_url TEXT NULL,
  biography TEXT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  UNIQUE KEY uk_politician_public_id (public_id),
  FULLTEXT KEY ft_politician_names (full_name, full_name_si, full_name_ta)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
