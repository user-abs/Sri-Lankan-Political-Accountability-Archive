# System Architecture

## 1. Architecture summary

The current implementation is a staged MVP. It includes a MySQL-backed public
politician directory, statement search and detail pages, and a separate
editorial workspace. The current editorial backend accepts source URLs and
metadata; binary evidence uploads, account editing/deactivation, configurable
role permissions, and response or correction workflows remain future work.

The MVP is a modular full-stack application:

```text
Public React/Vite app
          |
          v
Express REST API
          |
          +--> MySQL
          +--> S3-compatible object storage
          +--> Optional MySQL full-text search
```

A separate React route group or independent build provides the administrative portal. Both applications consume the same versioned API and share design primitives, validation types and domain constants where practical.

## 2. Runtime components

| Component | Responsibility |
| --- | --- |
| Public web app | Directory, search, profile and statement pages |
| Admin web app | Profile, statement, evidence, verification and audit workflows |
| Express API | Authentication, RBAC, validation, business rules, publication workflow |
| MySQL | Canonical structured data and full-text search |
| Object storage | Original and archived media/documents |
| Background jobs | Upload validation, thumbnail extraction, backups and future analysis |

The public API must never directly expose drafts or internal review notes.

## 3. Backend structure

Use a layered module organization:

```text
Route -> Controller -> Service -> Repository -> Database
```

Cross-cutting middleware should handle:

- Request identifiers
- Authentication
- Authorization
- Zod or equivalent request validation
- Error normalization
- Rate limiting
- Audit logging
- Dependency and health checks

Repositories own SQL; services own workflow and domain rules.

## 4. Authentication and authorization

For browser-based administration:

- HttpOnly, Secure-in-production, SameSite=Strict session cookies
- CSRF protection for cookie-authenticated mutations
- Opaque random session identifiers stored only as SHA-256 hashes in MySQL
- Eight-hour expiry with database-backed revocation at logout
- Argon2id password hashing
- Account lockout and password reset rate limits

The current implementation rate-limits login attempts per API process. A
multi-instance production deployment should configure a shared rate-limit
store and trusted-proxy settings.

Recommended MVP roles:

| Role | Permissions |
| --- | --- |
| Super administrator | Manage administrators, roles and system configuration |
| Chief editor | Final publication, withdrawal and disposition authority |
| Editor | Editorial review, relationship approval and publication preparation |
| Verifier | Evidence and factual/source assessments |
| Researcher | Create drafts and attach evidence |
| Moderator | Manage submissions and disputes |

Permissions are server-side capabilities, not only UI menu visibility.

## 5. API conventions

- RESTful JSON resources under `/api/v1`
- Stable public resource identifiers using ULID or a comparable identifier
- Cursor or numeric pagination with stable ordering
- RFC 7807-style error responses
- UTC ISO 8601 timestamps
- `GET` public routes require no authentication
- Mutating routes require explicit permissions and audit entries

Core resources:

```text
/api/v1/politicians
/api/v1/politicians/:id/statements
/api/v1/parties
/api/v1/statements
/api/v1/statements/:id/sources
/api/v1/statements/:id/relations
/api/v1/statements/:id/reviews
/api/v1/search
/api/v1/corrections
/api/v1/responses
/api/v1/admin/audit-logs
/api/v1/admin/users
```

Final route shapes should be fixed in an OpenAPI document before frontend integration.

## 6. Publication state machine

```text
draft
  -> screened
  -> evidence_reviewed
  -> editorial_review
  -> published

Any applicable state -> disputed
Any non-draft state  -> withdrawn
published            -> corrected
```

The first implementation uses `draft -> under_review -> published`, with
`withdrawn` reserved for future moderation. Each submit increments a review
cycle. Evidence and editorial approvals must be the latest approved decisions
in the active cycle, come from distinct reviewers, and neither reviewer may be
the statement author. Publication requires a separate Chief Editor permission.

## 7. Evidence storage

Presigned uploads directly to S3-compatible storage are the planned evidence
implementation; the current stage stores source URLs and metadata only.
Express shall create a pending evidence record, then validate the object and
checksum after storage.

Evidence lifecycle:

1. Create pending evidence metadata.
2. Issue an upload URL.
3. Upload directly to object storage.
4. Validate MIME type and size.
5. Calculate and persist SHA-256.
6. Make the evidence available for review.
7. Preserve original media and make excerpts separately identifiable.

Object keys shall be immutable and prefixed by the public statement identifier and evidence identifier.

## 8. Search

MVP search uses MySQL `MATCH ... AGAINST` with a fallback `LIKE` strategy for short or mixed-language terms only if required.

Required public search fields:

- Quotation text
- Politician name
- Party
- Category
- Statement type
- Language
- Statement date
- Verification status
- Publication date

Search indexing should be updated inside the publication transaction or by a transaction-outbox worker.

Future upgrades may add OpenSearch or Elasticsearch without changing public URLs or domain models.

## 9. Data integrity and audit

- Public presentation views use explicit publication predicates.
- No database or application cascade deletes published statements.
- Corrections use append-only change or review records.
- Audit logs record before/after state and request identifier.
- Financial and political conflict-of-interest declarations are stored outside statement editing flows.

## 10. Deployment

Recommended environments:

- `development`
- `staging`
- `production`

Deploy the public and administrative web builds behind HTTPS. The Express API should run in stateless containers. MySQL and object storage should be managed services or independently backed services.

Minimum production controls:

- TLS
- Secret manager
- Database TLS
- Automated migrations
- Automated database backup
- Object-storage versioning
- Restore testing
- Log aggregation
- Health and readiness endpoints
- Rate limiting
- Dependency update process

## 11. Testing strategy

| Level | Coverage |
| --- | --- |
| Unit | State transitions, permissions, checksums, validation |
| Integration | API, database, authentication and audit behavior |
| Component | Public and administrative React flows |
| End-to-end | Publication, search, permanent detail, correction and withdrawal |
| Security | Authorization matrix, upload validation, CSRF, rate limits |
| Data | Migration rollback and referential integrity |

Tests should verify that draft and withdrawn records never appear in public API responses.

## 12. Observability

Record structured logs for:

- API requests and request IDs
- Authentication and authorization failures
- Publication state transitions
- Evidence upload failures
- Search errors and query duration
- Backup and restore results

Do not log passwords, session secrets or raw evidence file contents.

## 13. Current API coverage

- Public: `GET /api/v1/statements`, `GET /api/v1/statements/:id`
- Session: `POST /api/v1/admin/auth/login`, `GET /api/v1/admin/auth/me`, `POST /api/v1/admin/auth/logout`
- Editorial: parties, politicians, statement drafts, source URLs, review submission and publication
- Administration: initial bootstrap, role-scoped account creation, and audit-log viewing
- Bootstrap: one-time `npm run admin:bootstrap` command for the initial super administrator
