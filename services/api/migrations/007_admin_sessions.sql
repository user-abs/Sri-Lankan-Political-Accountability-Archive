CREATE TABLE IF NOT EXISTS admin_sessions (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  admin_user_id BIGINT UNSIGNED NOT NULL,
  session_token_hash CHAR(64) NOT NULL,
  csrf_token_hash CHAR(64) NOT NULL,
  expires_at TIMESTAMP(6) NOT NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  last_seen_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY uk_admin_session_token (session_token_hash),
  CONSTRAINT fk_session_admin_user FOREIGN KEY (admin_user_id) REFERENCES admin_users(id),
  INDEX idx_admin_session_expiry (expires_at)
) ENGINE=InnoDB;
