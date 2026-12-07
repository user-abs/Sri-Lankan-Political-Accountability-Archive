import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import argon2 from "argon2";
import { ulid } from "ulid";
import type { StatementSourceType, StatementType, StatementLanguage } from "./types.js";

export interface AdminStatementInput {
  politicianId: string;
  categoryId: number | null;
  quotation: string;
  statementDate: string | null;
  datePrecision: "day" | "month" | "year" | "unknown";
  location: string | null;
  language: StatementLanguage;
  statementType: StatementType;
  context: string | null;
}

export interface SourceInput {
  sourceType: StatementSourceType;
  url: string;
  publisher: string | null;
  publicationDate: string | null;
  archivedUrl: string | null;
  notes: string | null;
}

export interface ReviewInput {
  stage: "evidence" | "editorial";
  sourceAssessment: "not_reviewed" | "verified" | "disputed" | "insufficient_evidence";
  factualAssessment: "not_applicable" | "supported" | "disputed" | "misleading" | "false" | "insufficient_evidence" | "not_assessed";
  decision: "approved" | "changes_required" | "disputed" | "rejected";
  notes: string | null;
}

export interface AdminStatementRow {
  id: string;
  quotation: string;
  publicationStatus: string;
  statementDate: string | null;
  categoryId: number | null;
  context: string | null;
  location: string | null;
  statementType: StatementType;
  language: StatementLanguage;
  politician: { id: string; name: string };
  sourceCount: number;
  createdById: number;
  createdBy: string;
  createdAt: string;
}

export interface CategoryRow {
  id: number;
  slug: string;
  name: string;
}

export interface AdminRoleRow {
  id: number;
  name: string;
}

export class EditorialNotFoundError extends Error {}
export class EditorialConflictError extends Error {}
export class EditorialValidationError extends Error {}

interface IdRow extends RowDataPacket {
  id: number;
}

interface StatementOwnerRow extends RowDataPacket {
  id: number;
  created_by: number;
  publication_status: string;
  review_cycle: number;
}

interface StatementDraftRow extends StatementOwnerRow {
  politician_id: number;
  category_id: number | null;
  quotation: string;
  statement_date: string | null;
  date_precision: string;
  location: string | null;
  language: string;
  statement_type: string;
  context: string | null;
}

interface ReviewApprovalRow extends RowDataPacket {
  review_stage: "evidence" | "editorial";
  reviewer_id: number;
  source_assessment: string;
  factual_assessment: string;
  decision: string;
}

interface AdminStatementDatabaseRow extends RowDataPacket {
  public_id: string;
  quotation: string;
  publication_status: string;
  statement_date: string | null;
  category_id: number | null;
  context: string | null;
  location: string | null;
  statement_type: StatementType;
  language: StatementLanguage;
  politician_id: string;
  politician_name: string;
  source_count: number;
  display_name: string;
  created_by: number;
  created_at: string;
}

export interface AdminAuditLog {
  id: number;
  actor: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before: unknown;
  after: unknown;
  requestId: string | null;
  createdAt: string;
}

interface AuditLogDatabaseRow extends RowDataPacket {
  id: number;
  actor: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  before_json: unknown;
  after_json: unknown;
  request_id: string | null;
  created_at: string;
}

async function writeAudit(
  connection: PoolConnection,
  actorId: number,
  action: string,
  entityType: string,
  entityId: string,
  after: unknown,
  requestId: string | undefined,
  before: unknown = null,
): Promise<void> {
  await connection.execute(
    `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, before_json, after_json, request_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      actorId,
      action,
      entityType,
      entityId,
      before === null ? null : JSON.stringify(before),
      after === null ? null : JSON.stringify(after),
      requestId ?? null,
    ],
  );
}

export class MySqlEditorialStore {
  constructor(private readonly pool: Pool) {}

  async listCategories(): Promise<CategoryRow[]> {
    const [rows] = await this.pool.execute<Array<CategoryRow & RowDataPacket>>(
      "SELECT id, slug, name FROM statement_categories ORDER BY name ASC",
    );
    return rows;
  }

  async listPoliticians(): Promise<Array<{ id: string; name: string }>> {
    const [rows] = await this.pool.execute<Array<RowDataPacket & { public_id: string; full_name: string }>>(
      "SELECT public_id, full_name FROM politicians WHERE is_active = TRUE ORDER BY full_name ASC",
    );
    return rows.map((row) => ({ id: row.public_id, name: row.full_name }));
  }

  async listAdminStatements(): Promise<AdminStatementRow[]> {
    const [rows] = await this.pool.execute<AdminStatementDatabaseRow[]>(
      `SELECT statement.public_id, statement.quotation, statement.publication_status,
              statement.statement_date, statement.category_id, statement.context, statement.location,
              statement.statement_type, statement.language,
              politician.public_id AS politician_id, politician.full_name AS politician_name,
              (SELECT COUNT(*) FROM statement_sources AS source WHERE source.statement_id = statement.id) AS source_count,
              author.id AS created_by, author.display_name, statement.created_at
       FROM statements AS statement
       JOIN politicians AS politician ON politician.id = statement.politician_id
       JOIN admin_users AS author ON author.id = statement.created_by
       ORDER BY statement.updated_at DESC, statement.id DESC
       LIMIT 100`,
    );
    return rows.map((row) => ({
      id: row.public_id,
      quotation: row.quotation,
      publicationStatus: row.publication_status,
      statementDate: row.statement_date,
      categoryId: row.category_id,
      context: row.context,
      location: row.location,
      statementType: row.statement_type,
      language: row.language,
      politician: { id: row.politician_id, name: row.politician_name },
      sourceCount: Number(row.source_count),
      createdById: row.created_by,
      createdBy: row.display_name,
      createdAt: row.created_at,
    }));
  }

  async createParty(
    actorId: number,
    name: string,
    slug: string,
    nameSi: string | null,
    nameTa: string | null,
    requestId?: string,
  ): Promise<number> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [result] = await connection.execute(
        "INSERT INTO political_parties (name, slug, name_si, name_ta) VALUES (?, ?, ?, ?)",
        [name, slug, nameSi, nameTa],
      );
      const partyId = "insertId" in result ? Number(result.insertId) : 0;
      await writeAudit(connection, actorId, "created", "political_party", String(partyId), {
        name,
        slug,
        nameSi,
        nameTa,
      }, requestId);
      await connection.commit();
      return partyId;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async createPolitician(
    actorId: number,
    input: { fullName: string; fullNameSi: string | null; fullNameTa: string | null; biography: string | null },
    requestId?: string,
  ): Promise<{ id: string }> {
    const connection = await this.pool.getConnection();
    const publicId = ulid();
    try {
      await connection.beginTransaction();
      await connection.execute(
        `INSERT INTO politicians (public_id, full_name, full_name_si, full_name_ta, biography)
         VALUES (?, ?, ?, ?, ?)`,
        [publicId, input.fullName, input.fullNameSi, input.fullNameTa, input.biography],
      );
      await writeAudit(connection, actorId, "created", "politician", publicId, input, requestId);
      await connection.commit();
      return { id: publicId };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async addPartyHistory(
    actorId: number,
    politicianPublicId: string,
    partyId: number,
    startDate: string | null,
    isCurrent: boolean,
    requestId?: string,
  ): Promise<void> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [politicians] = await connection.execute<IdRow[]>(
        "SELECT id FROM politicians WHERE public_id = ? LIMIT 1 FOR UPDATE",
        [politicianPublicId],
      );
      if (!politicians[0]) throw new EditorialNotFoundError("Politician profile not found");
      await connection.execute(
        `INSERT INTO politician_party_history (politician_id, party_id, start_date, is_current)
         VALUES (?, ?, ?, ?)`,
        [politicians[0].id, partyId, startDate, isCurrent],
      );
      await writeAudit(
        connection,
        actorId,
        "added_party_history",
        "politician",
        politicianPublicId,
        { partyId, startDate, isCurrent },
        requestId,
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async createStatement(actorId: number, input: AdminStatementInput, requestId?: string): Promise<{ id: string }> {
    const connection = await this.pool.getConnection();
    const publicId = ulid();
    try {
      await connection.beginTransaction();
      const [politicians] = await connection.execute<IdRow[]>(
        "SELECT id FROM politicians WHERE public_id = ? AND is_active = TRUE LIMIT 1 FOR SHARE",
        [input.politicianId],
      );
      if (!politicians[0]) throw new EditorialNotFoundError("Politician profile not found");
      await connection.execute(
        `INSERT INTO statements (
          public_id, politician_id, category_id, quotation, statement_date, date_precision,
          location, language, statement_type, context, created_by, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          publicId,
          politicians[0].id,
          input.categoryId,
          input.quotation,
          input.statementDate,
          input.datePrecision,
          input.location,
          input.language,
          input.statementType,
          input.context,
          actorId,
          actorId,
        ],
      );
      await writeAudit(connection, actorId, "created", "statement", publicId, input, requestId);
      await connection.commit();
      return { id: publicId };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async updateDraftStatement(
    actorId: number,
    statementPublicId: string,
    input: AdminStatementInput,
    requestId?: string,
  ): Promise<void> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [statements] = await connection.execute<StatementDraftRow[]>(
        `SELECT id, created_by, publication_status, review_cycle, quotation,
                politician_id, category_id, statement_date, date_precision, location,
                language, statement_type, context
         FROM statements
         WHERE public_id = ? LIMIT 1 FOR UPDATE`,
        [statementPublicId],
      );
      const statement = statements[0];
      if (!statement) throw new EditorialNotFoundError("Statement not found");
      if (statement.publication_status !== "draft" || statement.created_by !== actorId) {
        throw new EditorialConflictError("Only the author may edit a draft statement");
      }
      const [politicians] = await connection.execute<IdRow[]>(
        "SELECT id FROM politicians WHERE public_id = ? AND is_active = TRUE LIMIT 1 FOR SHARE",
        [input.politicianId],
      );
      if (!politicians[0]) throw new EditorialNotFoundError("Politician profile not found");
      await connection.execute(
        `UPDATE statements
         SET politician_id = ?, category_id = ?, quotation = ?, statement_date = ?,
             date_precision = ?, location = ?, language = ?, statement_type = ?,
             context = ?, updated_by = ?
         WHERE id = ?`,
        [
          politicians[0].id,
          input.categoryId,
          input.quotation,
          input.statementDate,
          input.datePrecision,
          input.location,
          input.language,
          input.statementType,
          input.context,
          actorId,
          statement.id,
        ],
      );
      await writeAudit(connection, actorId, "updated_draft", "statement", statementPublicId, input, requestId, {
        politicianId: statement.politician_id,
        categoryId: statement.category_id,
        quotation: statement.quotation,
        statementDate: statement.statement_date,
        datePrecision: statement.date_precision,
        location: statement.location,
        language: statement.language,
        statementType: statement.statement_type,
        context: statement.context,
      });
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async addSource(actorId: number, statementPublicId: string, input: SourceInput, requestId?: string): Promise<void> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [statements] = await connection.execute<StatementOwnerRow[]>(
        `SELECT id, created_by, publication_status, review_cycle FROM statements
         WHERE public_id = ? LIMIT 1 FOR UPDATE`,
        [statementPublicId],
      );
      const statement = statements[0];
      if (!statement) throw new EditorialNotFoundError("Statement not found");
      if (statement.publication_status !== "draft" || statement.created_by !== actorId) {
        throw new EditorialConflictError("Only the author may add sources while a statement is a draft");
      }
      await connection.execute(
        `INSERT INTO statement_sources (
          statement_id, source_type, url, publisher, publication_date, archived_url, notes, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          statement.id,
          input.sourceType,
          input.url,
          input.publisher,
          input.publicationDate,
          input.archivedUrl,
          input.notes,
          actorId,
        ],
      );
      await writeAudit(connection, actorId, "added_source", "statement", statementPublicId, {
        ...input,
        notes: input.notes ? "[internal notes]" : null,
      }, requestId);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async submitForReview(actorId: number, statementPublicId: string, requestId?: string): Promise<void> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [statements] = await connection.execute<StatementOwnerRow[]>(
        `SELECT statement.id, statement.created_by, statement.publication_status, statement.review_cycle
         FROM statements AS statement WHERE statement.public_id = ? LIMIT 1 FOR UPDATE`,
        [statementPublicId],
      );
      const statement = statements[0];
      if (!statement) throw new EditorialNotFoundError("Statement not found");
      if (statement.created_by !== actorId) throw new EditorialConflictError("Only the author may submit this draft");
      if (statement.publication_status !== "draft") throw new EditorialConflictError("Only a draft can be submitted");
      const [sources] = await connection.execute<Array<RowDataPacket & { total: number }>>(
        "SELECT COUNT(*) AS total FROM statement_sources WHERE statement_id = ?",
        [statement.id],
      );
      if (Number(sources[0]?.total ?? 0) === 0) {
        throw new EditorialValidationError("Add at least one source before submitting for review");
      }
      await connection.execute(
        `UPDATE statements
         SET publication_status = 'under_review', review_cycle = review_cycle + 1,
             submitted_at = CURRENT_TIMESTAMP(6), updated_by = ?
         WHERE id = ?`,
        [actorId, statement.id],
      );
      await writeAudit(connection, actorId, "submitted_for_review", "statement", statementPublicId, {
        publicationStatus: "under_review",
      }, requestId);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async reviewStatement(
    actorId: number,
    statementPublicId: string,
    input: ReviewInput,
    requestId?: string,
  ): Promise<void> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [statements] = await connection.execute<StatementOwnerRow[]>(
        `SELECT id, created_by, publication_status, review_cycle FROM statements
         WHERE public_id = ? LIMIT 1 FOR UPDATE`,
        [statementPublicId],
      );
      const statement = statements[0];
      if (!statement) throw new EditorialNotFoundError("Statement not found");
      if (statement.publication_status !== "under_review") {
        throw new EditorialConflictError("Only statements under review can be reviewed");
      }
      if (statement.created_by === actorId) {
        throw new EditorialConflictError("The statement author cannot review their own statement");
      }
      await connection.execute(
        `INSERT INTO verification_reviews (
          statement_id, review_cycle, reviewer_id, review_stage, source_assessment,
          factual_assessment, decision, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          statement.id,
          statement.review_cycle,
          actorId,
          input.stage,
          input.sourceAssessment,
          input.factualAssessment,
          input.decision,
          input.notes,
        ],
      );
      if (input.decision === "changes_required") {
        await connection.execute(
          `UPDATE statements SET publication_status = 'draft', updated_by = ?
           WHERE id = ?`,
          [actorId, statement.id],
        );
      }
      await writeAudit(connection, actorId, "reviewed", "statement", statementPublicId, {
        stage: input.stage,
        decision: input.decision,
      }, requestId);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async publishStatement(actorId: number, statementPublicId: string, requestId?: string): Promise<void> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [statements] = await connection.execute<StatementOwnerRow[]>(
        `SELECT id, created_by, publication_status, review_cycle FROM statements
         WHERE public_id = ? LIMIT 1 FOR UPDATE`,
        [statementPublicId],
      );
      const statement = statements[0];
      if (!statement) throw new EditorialNotFoundError("Statement not found");
      if (statement.publication_status !== "under_review") {
        throw new EditorialConflictError("Only statements under review can be published");
      }

      const [reviews] = await connection.execute<ReviewApprovalRow[]>(
        `SELECT review_stage, reviewer_id, source_assessment, factual_assessment, decision
         FROM verification_reviews
         WHERE statement_id = ? AND review_cycle = ? AND reviewer_id <> ?
         ORDER BY created_at DESC, id DESC`,
        [statement.id, statement.review_cycle, statement.created_by],
      );
      const latestByStage = new Map<string, ReviewApprovalRow>();
      for (const review of reviews) {
        if (!latestByStage.has(review.review_stage)) latestByStage.set(review.review_stage, review);
      }
      const evidenceReview = latestByStage.get("evidence");
      const editorialReview = latestByStage.get("editorial");
      if (
        !evidenceReview ||
        evidenceReview.decision !== "approved" ||
        evidenceReview.source_assessment !== "verified" ||
        !editorialReview ||
        editorialReview.decision !== "approved" ||
        evidenceReview.reviewer_id === editorialReview.reviewer_id
      ) {
        throw new EditorialConflictError(
          "Publication requires verified evidence and editorial approvals from two different reviewers",
        );
      }

      const factualAssessment = editorialReview.factual_assessment;
      const verificationStatus = evidenceReview.source_assessment === "verified" ? "verified_source" : "under_review";
      await connection.execute(
        `UPDATE statements
         SET publication_status = 'published', verification_status = ?,
             factual_assessment = ?, published_by = ?, published_at = CURRENT_TIMESTAMP(6),
             updated_by = ?
         WHERE id = ?`,
        [verificationStatus, factualAssessment, actorId, actorId, statement.id],
      );
      await writeAudit(connection, actorId, "published", "statement", statementPublicId, {
        publicationStatus: "published",
        verificationStatus,
        factualAssessment,
      }, requestId);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async listParties(): Promise<Array<{ id: number; slug: string; name: string }>> {
    const [rows] = await this.pool.execute<Array<RowDataPacket & { id: number; slug: string; name: string }>>(
      "SELECT id, slug, name FROM political_parties ORDER BY name ASC",
    );
    return rows;
  }

  async listRoles(): Promise<AdminRoleRow[]> {
    const [rows] = await this.pool.execute<Array<RowDataPacket & AdminRoleRow>>(
      "SELECT id, name FROM admin_roles ORDER BY id ASC",
    );
    return rows;
  }

  async listAuditLogs(limit: number): Promise<AdminAuditLog[]> {
    const [rows] = await this.pool.execute<AuditLogDatabaseRow[]>(
      `SELECT log.id, user.display_name AS actor, log.action, log.entity_type,
              log.entity_id, log.before_json, log.after_json, log.request_id, log.created_at
       FROM audit_logs AS log
       LEFT JOIN admin_users AS user ON user.id = log.actor_id
       ORDER BY log.id DESC
       LIMIT ?`,
      [limit],
    );
    return rows.map((row) => ({
      id: row.id,
      actor: row.actor,
      action: row.action,
      entityType: row.entity_type,
      entityId: row.entity_id,
      before: row.before_json,
      after: row.after_json,
      requestId: row.request_id,
      createdAt: row.created_at,
    }));
  }

  async createAdminUser(
    actorId: number,
    input: { email: string; displayName: string; password: string; roleName: string },
    requestId?: string,
  ): Promise<{ id: number; email: string; displayName: string; role: string }> {
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [roles] = await connection.execute<Array<RowDataPacket & { id: number }>>(
        "SELECT id FROM admin_roles WHERE name = ? LIMIT 1 FOR SHARE",
        [input.roleName],
      );
      const roleId = roles[0]?.id;
      if (!roleId) throw new EditorialNotFoundError("Administrator role not found");
      const [result] = await connection.execute(
        `INSERT INTO admin_users (email, display_name, password_hash, role_id)
         VALUES (?, ?, ?, ?)`,
        [input.email.toLowerCase(), input.displayName, passwordHash, roleId],
      );
      const id = "insertId" in result ? Number(result.insertId) : 0;
      await writeAudit(connection, actorId, "created", "admin_user", String(id), {
        email: input.email.toLowerCase(),
        displayName: input.displayName,
        role: input.roleName,
      }, requestId);
      await connection.commit();
      return { id, email: input.email.toLowerCase(), displayName: input.displayName, role: input.roleName };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async addPartyToPolitician(
    actorId: number,
    politicianId: string,
    partyId: number,
    startDate: string | null,
    isCurrent: boolean,
    requestId?: string,
  ): Promise<void> {
    return this.addPartyHistory(actorId, politicianId, partyId, startDate, isCurrent, requestId);
  }
}
