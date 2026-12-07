# Database Schema

## 1. Engine and conventions

- MySQL 8.0 or newer
- UTF8MB4 with Unicode collation
- InnoDB and foreign-key constraints
- `BIGINT UNSIGNED` primary keys
- UTC timestamps; application converts to Sri Lanka time for display
- Soft publication states are preferred to physical deletion
- URLs and immutable object keys are stored as text

The SQL below records the target schema. The applied MVP schema is maintained as
ordered migrations in [`services/api/migrations`](../services/api/migrations);
those migrations are authoritative when fields differ from this broader
blueprint. The current stage stores source URLs and metadata. Binary evidence,
relations, corrections, responses, and public submissions are future migrations.
The SQL snippets are grouped by domain and are not intended to run top-to-bottom
as one script; use the ordered migrations to create referenced tables safely.

## 2. Core entities

```sql
CREATE TABLE political_parties (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  slug VARCHAR(100) NOT NULL,
  name VARCHAR(255) NOT NULL,
  name_si VARCHAR(255) NULL,
  name_ta VARCHAR(255) NULL,
  abbreviation VARCHAR(50) NULL,
  founded_date DATE NULL,
  external_reference_url TEXT NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  UNIQUE KEY uk_party_slug (slug),
  UNIQUE KEY uk_party_name (name)
) ENGINE=InnoDB;

CREATE TABLE politicians (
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
) ENGINE=InnoDB;

CREATE TABLE politician_party_history (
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
  INDEX idx_party_history_politician_dates (politician_id, start_date, end_date)
) ENGINE=InnoDB;

CREATE TABLE politician_positions (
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
) ENGINE=InnoDB;
```

## 3. Statements and categorization

```sql
CREATE TABLE statement_categories (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  slug VARCHAR(100) NOT NULL,
  name VARCHAR(255) NOT NULL,
  name_si VARCHAR(255) NULL,
  name_ta VARCHAR(255) NULL,
  UNIQUE KEY uk_category_slug (slug)
) ENGINE=InnoDB;

CREATE TABLE statements (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  public_id CHAR(26) NOT NULL,
  politician_id BIGINT UNSIGNED NOT NULL,
  quotation TEXT NOT NULL,
  quotation_si TEXT NULL,
  quotation_ta TEXT NULL,
  statement_date DATE NULL,
  date_precision ENUM('day','month','year','unknown') NOT NULL DEFAULT 'unknown',
  location VARCHAR(255) NULL,
  language ENUM('en','si','ta','other') NOT NULL,
  statement_type ENUM('promise','opinion','factual_claim','announcement','position','other') NOT NULL,
  category_id BIGINT UNSIGNED NULL,
  context TEXT NULL,
  factual_assessment ENUM('not_applicable','supported','disputed','misleading','false','insufficient_evidence','not_assessed') NOT NULL DEFAULT 'not_assessed',
  verification_status ENUM('under_review','verified_source','disputed','corrected','insufficient_evidence','withdrawn') NOT NULL DEFAULT 'under_review',
  publication_status ENUM('draft','under_review','published','withdrawn') NOT NULL DEFAULT 'draft',
  review_cycle INT UNSIGNED NOT NULL DEFAULT 0,
  submitted_at TIMESTAMP(6) NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  updated_by BIGINT UNSIGNED NOT NULL,
  published_by BIGINT UNSIGNED NULL,
  published_at TIMESTAMP(6) NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  UNIQUE KEY uk_statement_public_id (public_id),
  CONSTRAINT fk_statement_politician FOREIGN KEY (politician_id) REFERENCES politicians(id),
  CONSTRAINT fk_statement_category FOREIGN KEY (category_id) REFERENCES statement_categories(id),
  CONSTRAINT fk_statement_creator FOREIGN KEY (created_by) REFERENCES admin_users(id),
  CONSTRAINT fk_statement_updater FOREIGN KEY (updated_by) REFERENCES admin_users(id),
  CONSTRAINT fk_statement_publisher FOREIGN KEY (published_by) REFERENCES admin_users(id),
  INDEX idx_statement_politician_date (politician_id, statement_date),
  INDEX idx_statement_publication (publication_status, published_at),
  FULLTEXT KEY ft_statement_text (quotation, quotation_si, quotation_ta)
) ENGINE=InnoDB;
```

## 4. Evidence and source records

```sql
CREATE TABLE statement_sources (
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
) ENGINE=InnoDB;

CREATE TABLE evidence_files (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  statement_id BIGINT UNSIGNED NOT NULL,
  source_id BIGINT UNSIGNED NULL,
  original_filename VARCHAR(255) NOT NULL,
  media_type VARCHAR(100) NOT NULL,
  byte_size BIGINT UNSIGNED NOT NULL,
  object_key VARCHAR(1024) NOT NULL,
  sha256 CHAR(64) NOT NULL,
  is_original BOOLEAN NOT NULL DEFAULT TRUE,
  upload_status ENUM('pending','stored','rejected','restricted') NOT NULL DEFAULT 'pending',
  collected_at TIMESTAMP(6) NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY uk_evidence_object_key (object_key),
  UNIQUE KEY uk_evidence_checksum (sha256),
  CONSTRAINT fk_evidence_statement FOREIGN KEY (statement_id) REFERENCES statements(id),
  CONSTRAINT fk_evidence_source FOREIGN KEY (source_id) REFERENCES statement_sources(id),
  INDEX idx_evidence_statement (statement_id)
) ENGINE=InnoDB;
```

`UNIQUE sha256` is suitable for default MVP byte-level deduplication but should be re-evaluated if one source legitimately appears under multiple editorial records.

## 5. Editorial review and relationships

```sql
CREATE TABLE verification_reviews (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  statement_id BIGINT UNSIGNED NOT NULL,
  review_cycle INT UNSIGNED NOT NULL DEFAULT 0,
  reviewer_id BIGINT UNSIGNED NOT NULL,
  review_stage ENUM('evidence','editorial') NOT NULL,
  source_assessment ENUM('not_reviewed','verified','disputed','insufficient_evidence') NOT NULL,
  factual_assessment ENUM('not_applicable','supported','disputed','misleading','false','insufficient_evidence','not_assessed') NOT NULL,
  decision ENUM('approved','rejected','changes_required','disputed','withdrawn') NOT NULL,
  notes TEXT NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_review_statement FOREIGN KEY (statement_id) REFERENCES statements(id),
  CONSTRAINT fk_review_reviewer FOREIGN KEY (reviewer_id) REFERENCES admin_users(id),
  INDEX idx_review_statement_stage (statement_id, review_stage, created_at),
  INDEX idx_review_cycle_stage (statement_id, review_cycle, review_stage, created_at)
) ENGINE=InnoDB;

CREATE TABLE statement_relations (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  from_statement_id BIGINT UNSIGNED NOT NULL,
  to_statement_id BIGINT UNSIGNED NOT NULL,
  relation_type ENUM('contradicts','changes_position','clarifies','withdraws','repeats','fulfills','partially_fulfills','unfulfilled','related') NOT NULL,
  justification TEXT NOT NULL,
  status ENUM('proposed','under_review','published','withdrawn') NOT NULL DEFAULT 'proposed',
  assessment_date DATE NULL,
  published_at TIMESTAMP(6) NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_relation_from FOREIGN KEY (from_statement_id) REFERENCES statements(id),
  CONSTRAINT fk_relation_to FOREIGN KEY (to_statement_id) REFERENCES statements(id),
  UNIQUE KEY uk_statement_relation (from_statement_id, to_statement_id, relation_type),
  INDEX idx_relation_to_status (to_statement_id, status)
) ENGINE=InnoDB;
```

## 6. Corrections and official responses

```sql
CREATE TABLE correction_requests (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  public_id CHAR(26) NOT NULL,
  statement_id BIGINT UNSIGNED NULL,
  politician_id BIGINT UNSIGNED NULL,
  requester_name VARCHAR(255) NULL,
  requester_email VARCHAR(255) NULL,
  identity_evidence TEXT NULL,
  requested_change TEXT NOT NULL,
  supporting_evidence TEXT NULL,
  status ENUM('received','under_review','accepted','partially_accepted','rejected','withdrawn') NOT NULL DEFAULT 'received',
  disposition TEXT NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  UNIQUE KEY uk_correction_public_id (public_id),
  CONSTRAINT fk_correction_statement FOREIGN KEY (statement_id) REFERENCES statements(id),
  CONSTRAINT fk_correction_politician FOREIGN KEY (politician_id) REFERENCES politicians(id)
) ENGINE=InnoDB;

CREATE TABLE official_responses (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  public_id CHAR(26) NOT NULL,
  statement_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(255) NULL,
  response_text TEXT NOT NULL,
  response_url TEXT NULL,
  publication_status ENUM('draft','review','published','withdrawn') NOT NULL DEFAULT 'draft',
  published_at TIMESTAMP(6) NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY uk_response_public_id (public_id),
  CONSTRAINT fk_response_statement FOREIGN KEY (statement_id) REFERENCES statements(id)
) ENGINE=InnoDB;

CREATE TABLE public_submissions (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  public_id CHAR(26) NOT NULL,
  politician_name VARCHAR(255) NOT NULL,
  quoted_text TEXT NOT NULL,
  statement_date DATE NULL,
  source_url TEXT NULL,
  context TEXT NULL,
  submitter_name VARCHAR(255) NULL,
  submitter_email VARCHAR(255) NULL,
  status ENUM('received','duplicate','screening','accepted','rejected','spam') NOT NULL DEFAULT 'received',
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY uk_submission_public_id (public_id),
  INDEX idx_submission_status_date (status, created_at)
) ENGINE=InnoDB;
```

## 7. Administration and auditing

```sql
CREATE TABLE admin_roles (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  permissions_json JSON NOT NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY uk_admin_role_name (name)
) ENGINE=InnoDB;

CREATE TABLE admin_users (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL,
  display_name VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role_id BIGINT UNSIGNED NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMP(6) NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  UNIQUE KEY uk_admin_email (email),
  CONSTRAINT fk_admin_role FOREIGN KEY (role_id) REFERENCES admin_roles(id)
) ENGINE=InnoDB;

CREATE TABLE admin_sessions (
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

CREATE TABLE audit_logs (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  actor_id BIGINT UNSIGNED NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(100) NOT NULL,
  entity_id VARCHAR(100) NOT NULL,
  before_json JSON NULL,
  after_json JSON NULL,
  request_id CHAR(36) NULL,
  ip_address VARCHAR(45) NULL,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES admin_users(id),
  INDEX idx_audit_entity (entity_type, entity_id),
  INDEX idx_audit_created (created_at)
) ENGINE=InnoDB;
```

## 8. Key relationships

- One politician has many statements and many dated party or position records.
- One statement belongs to one politician and may have many sources and evidence files.
- One statement may participate in many directed relationships.
- One statement may have many verification reviews.
- One statement may have many correction requests and official responses.
- Audit logs reference an actor and identify affected entities without relying on foreign-key cascades.

## 9. Publication integrity constraints

- Public statement queries require `publication_status = 'published'`.
- Withdrawn records remain indexed only internally by stable identifier.
- Review records are append-only.
- Published data updates should create an audit record and, where appropriate, a visible correction record.
- No application role should receive physical delete permission for published statements or evidence.
