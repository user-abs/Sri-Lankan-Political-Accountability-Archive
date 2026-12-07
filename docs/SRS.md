# Software Requirements Specification

## 1. Purpose

The Sri Lankan Political Accountability Archive is a public, independent web platform that preserves and makes searchable historical public statements made by Sri Lankan politicians.

This specification translates [../PLAN.txt](../PLAN.txt) into an MVP implementation baseline. The public archive must not require registration.

## 2. System scope

### 2.1 MVP

- Politician profiles and historical affiliations and positions
- Political party records
- Individual statement records
- Evidence and source attachments
- Statement categories and languages
- Editorial verification workflow
- Basic statement relationships
- Public politician directory
- Public statement search and politician timelines
- Administrative portal
- Role-based access control
- Audit logs and correction history

### 2.2 Explicitly deferred

- Public citizen submissions
- AI-assisted transcription or statement analysis
- Advanced analytics and public data exports
- Dedicated external search infrastructure
- Automatic contradiction detection

### 2.3 Current implementation boundary

The current working slice implements the public politician directory, public
statement search and detail pages, admin login, party and politician creation,
source URL records, and a two-reviewer publication workflow. Preserved media
uploads, statement relationships, correction requests, official responses,
account editing/deactivation, configurable role permissions, full statement
history timelines and annual reporting remain unimplemented; this is not yet
the complete MVP described below.

## 3. Actors

| Actor | Responsibilities |
| --- | --- |
| Public visitor | Search and view profiles, statements, evidence, verification history and relationships |
| Researcher | Create and edit draft profiles and statements; attach evidence |
| Verifier | Check evidence, source authenticity and context |
| Editor | Review statements and submit or approve publish-ready records |
| Chief editor | Perform final publication approval and disposition of sensitive records |
| Moderator | Manage public submissions and disputes after launch |
| Super administrator | Manage administrator accounts, roles and system configuration |

Politicians and political parties have no administrative access to their records.

## 4. Functional requirements

### FR-1 Public profile directory

The system shall allow public users to search and browse profiles by name, party, position, constituency and period.

Each profile shall preserve:

- Full name and photograph
- Political party history
- Public offices and positions
- Constituency
- Election participation
- Statement history
- Official responses
- Public profile change history

Historical values shall never be replaced or deleted silently. A profile change shall create a new version or dated record.

### FR-2 Statement management

An authorized researcher or editor shall create a statement record containing:

- A unique public statement identifier
- Politician
- Exact quotation or relevant excerpt
- Statement date and known location
- Category
- Language
- Statement type
- Context
- Source references
- Evidence files
- Verification status
- Publication status

Draft and published statements shall be stored separately from public presentation. Public APIs shall expose only records that have passed publication approval.

### FR-3 Evidence management

The system shall support original video, audio, transcript, document, article, social media post, press release and archived page sources.

Each source shall record:

- URL
- Publisher
- Publication date
- Collection date
- Archived copy location, if legally permitted
- SHA-256 checksum
- Researcher or verifier
- Verification notes

The system shall preserve original evidence separately from edited excerpts.

### FR-4 Verification workflow

A new statement shall follow an explicit state machine:

`draft -> screened -> evidence_reviewed -> editorial_review -> published`

Additional states shall include `disputed`, `withdrawn`, `corrected` and `insufficient_evidence`.

Rules:

- Source authenticity and factual accuracy shall be recorded as separate assessments.
- A second authorized reviewer shall approve publication.
- The user who last edited a record shall not be the sole approver of it.
- Publication and withdrawal shall require an audit entry.
- A published record shall remain in the database after a correction or withdrawal.

### FR-5 Statement relationships

Editors shall connect statement records using:

- `contradicts`
- `changes_position`
- `clarifies`
- `withdraws`
- `repeats`
- `fulfills`
- `partially_fulfills`
- `unfulfilled`
- `related`

Each relationship shall require a status, justification, reviewer and assessment date. A proposed relationship shall not publish automatically.

### FR-6 Public search

Public users shall search ordinary words or phrases and filter by:

- Politician
- Party
- Date range
- Category
- Language
- Statement type
- Verification status
- Publication date

MySQL full-text search is the MVP search implementation. Search terms and filters shall not expose draft or withdrawn internal records.

### FR-7 Public detail pages

Every published statement shall have a permanent URL. A detail page shall include the quotation, source, context, statement metadata, verification history, evidence links, relationship assessments and official responses.

The public API shall also support stable identifiers suitable for sharing and future sitemap generation.

### FR-8 Administrative portal

The administrative application shall provide:

- Dashboard
- Politicians
- Parties
- Statements
- Evidence
- Verification queue
- Relationships
- Contributors queue
- Corrections
- Responses
- Users and role management
- Audit log
- Transparency reports

### FR-9 Correction requests and official responses

Before public submissions are enabled, the system shall be capable of storing correction requests and official responses.

Every correction request shall record the requester, identity evidence, requested change, supporting evidence, disposition and reviewer. Accepted corrections shall remain visibly linked to the original record.

### FR-10 Audit logging

The system shall append immutable audit records for administrator actions including create, edit, approve, publish, unpublish, correct, relate, and permission changes.

An audit record shall include actor, action, entity, entity identifier, before/after values, timestamp and request identifier.

### FR-11 Public transparency

The public website shall expose, where appropriate:

- Methodology
- Verification definitions
- Corrections
- Disputed assessments
- Source availability
- Annual archive and review metrics
- Funding disclosures and governance documents

## 5. Non-functional requirements

### NFR-1 Security

- Passwords shall use Argon2id or an equivalently strong password KDF.
- Browser sessions shall use an HttpOnly, Secure, SameSite cookie.
- JWT use, if required for API clients, shall be short-lived and rotateable.
- RBAC shall be enforced server-side on every mutation.
- Public uploads shall be disabled until the public submission module is enabled.
- Uploads shall enforce allowlists, maximum sizes and malware-scanning hooks.

### NFR-2 Privacy and legal handling

- Original evidence and long-term record retention shall follow Sri Lankan legal review.
- Restricted or withdrawn records shall not be silently rewritten.
- Takedown and correction actions shall create a public or administrator-visible disposition record.

### NFR-3 Availability and recovery

- The database and evidence store shall have scheduled backups.
- Restore procedures shall be tested.
- Application configuration shall not contain credentials.
- Public pages shall tolerate evidence storage outages by presenting source metadata.

### NFR-4 Accessibility and localization

- Public pages shall meet WCAG 2.2 AA.
- Data shall support Sinhala, Tamil and English Unicode and locale-safe sorting.
- Responsive layouts shall cover mobile and desktop.

### NFR-5 Integrity

- Evidence files shall use immutable object keys and SHA-256 checksums.
- Database and object-storage deletion of published evidence shall require a controlled disposition and audit record.
- Important publication changes shall require dual approval.

### NFR-6 Performance

- Directory and statement list pages should target a P95 server response below 500 ms for the MVP dataset.
- Search queries shall use indexed text and bounded pagination.
- Media shall be streamed or linked rather than proxied through Express.

### NFR-7 SEO

- Public profile and statement routes shall return crawlable HTML or pre-rendered metadata.
- Permanent URLs shall remain stable.
- Canonical URLs and structured metadata shall be generated for public records.

## 6. Acceptance criteria

The MVP is complete when:

1. An administrator can create and maintain a politician profile and historical affiliations.
2. An authorized user can create a draft statement and attach a source reference; binary evidence upload remains a follow-on requirement.
3. A statement passes a two-person publication review.
4. A public visitor can open a permanent statement URL without logging in.
5. A public visitor can search statements and filter by core dimensions.
6. A published relationship can be viewed on both connected statement pages (future stage).
7. Corrections remain visible and do not erase original values (future stage).
8. Publish, edit and review actions appear in the audit log.
9. Draft and unapproved records are absent from public APIs.

