import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { ulid } from "ulid";
import { pool } from "./db/pool.js";
import { MySqlEditorialStore } from "./statements/editorial-store.js";

interface IdRow extends RowDataPacket {
  id: number;
}

interface AdminRow extends RowDataPacket {
  id: number;
}

interface SeedStatementRow extends RowDataPacket {
  public_id: string;
  publication_status: string;
  created_by: number;
}

const sources = {
  bbcElection: {
    url: "https://www.bbc.com/news/articles/clyznjz3d78o",
    publisher: "BBC News",
    publicationDate: "2024-09-22",
  },
  nppManifesto: {
    url: "https://www.dailymirror.lk/breaking-news/Election-manifesto-of-National-Peoples-Power-unveiled/108-290325",
    publisher: "Daily Mirror",
    publicationDate: "2024-08-26",
  },
  sjbManifesto: {
    url: "https://www.dailymirror.lk/breaking-news/Sajith-Premadasa-launches-Win-For-All-Presidential-manifesto/108-290616",
    publisher: "Daily Mirror",
    publicationDate: "2024-08-29",
  },
} as const;

const seedStatements = [
  {
    politician: "Anura Kumara Dissanayake",
    quotation: "this victory belongs to us all",
    statementDate: "2024-09-22",
    context:
      "BBC News attributes this post-election message to Dissanayake on X. Confirm the original post before publication.",
    source: sources.bbcElection,
    sourceNotes: "Secondary report quoting a post on X; verify against the original post before publication.",
  },
  {
    politician: "Sajith Premadasa",
    quotation: "Win For All",
    statementDate: "2024-08-29",
    context:
      "Title of the presidential manifesto launched by Sajith Premadasa. This is a document title, not a policy claim.",
    source: sources.sjbManifesto,
    sourceNotes: "Daily Mirror reports this as the title of Premadasa's presidential manifesto.",
  },
] as const;

async function recordAudit(
  connection: Awaited<ReturnType<typeof pool.getConnection>>,
  adminId: number,
  entityType: string,
  entityId: string,
  after: Record<string, string>,
): Promise<void> {
  await connection.execute(
    `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, after_json)
     VALUES (?, 'seeded', ?, ?, ?)`,
    [adminId, entityType, entityId, JSON.stringify(after)],
  );
}

async function findOrCreateParty(
  connection: Awaited<ReturnType<typeof pool.getConnection>>,
  adminId: number,
  party: { slug: string; name: string; abbreviation: string; sourceUrl: string },
): Promise<number> {
  const [rows] = await connection.execute<IdRow[]>(
    "SELECT id FROM political_parties WHERE slug = ? LIMIT 1",
    [party.slug],
  );
  if (rows[0]) return rows[0].id;

  const [result] = await connection.execute<ResultSetHeader>(
    `INSERT INTO political_parties (slug, name, abbreviation, external_reference_url)
     VALUES (?, ?, ?, ?)`,
    [party.slug, party.name, party.abbreviation, party.sourceUrl],
  );
  await recordAudit(connection, adminId, "political_party", String(result.insertId), {
    name: party.name,
    sourceUrl: party.sourceUrl,
  });
  return result.insertId;
}

async function findOrCreatePolitician(
  connection: Awaited<ReturnType<typeof pool.getConnection>>,
  adminId: number,
  politician: { name: string; biography: string; sourceUrl: string },
): Promise<number> {
  const [rows] = await connection.execute<IdRow[]>(
    "SELECT id FROM politicians WHERE full_name = ? LIMIT 1",
    [politician.name],
  );
  if (rows[0]) return rows[0].id;

  const [result] = await connection.execute<ResultSetHeader>(
    `INSERT INTO politicians (public_id, full_name, biography)
     VALUES (?, ?, ?)`,
    [ulid(), politician.name, politician.biography],
  );
  await recordAudit(connection, adminId, "politician", String(result.insertId), {
    name: politician.name,
    sourceUrl: politician.sourceUrl,
  });
  return result.insertId;
}

async function addPartyHistory(
  connection: Awaited<ReturnType<typeof pool.getConnection>>,
  politicianId: number,
  partyId: number,
  sourceUrl: string,
): Promise<void> {
  const [rows] = await connection.execute<IdRow[]>(
    `SELECT id FROM politician_party_history
     WHERE politician_id = ? AND party_id = ? AND source_url = ?
     LIMIT 1`,
    [politicianId, partyId, sourceUrl],
  );
  if (rows.length > 0) return;

  await connection.execute(
    `INSERT INTO politician_party_history (politician_id, party_id, is_current, source_url)
     VALUES (?, ?, TRUE, ?)`,
    [politicianId, partyId, sourceUrl],
  );
}

async function addDraftStatement(
  connection: Awaited<ReturnType<typeof pool.getConnection>>,
  adminId: number,
  politicianId: number,
  statement: (typeof seedStatements)[number],
): Promise<string | null> {
  const [existing] = await connection.execute<SeedStatementRow[]>(
    `SELECT statement.public_id, statement.publication_status, statement.created_by
     FROM statements AS statement
     JOIN statement_sources AS source ON source.statement_id = statement.id
     WHERE statement.politician_id = ? AND statement.quotation = ? AND source.url = ?
     LIMIT 1`,
    [politicianId, statement.quotation, statement.source.url],
  );
  if (existing[0]) {
    if (existing[0].publication_status !== "draft") return null;
    if (existing[0].created_by !== adminId) {
      throw new Error(`Seed draft ${existing[0].public_id} must be submitted by its author.`);
    }
    return existing[0].public_id;
  }

  const publicId = ulid();
  const [result] = await connection.execute<ResultSetHeader>(
    `INSERT INTO statements (
       public_id, politician_id, quotation, statement_date, date_precision,
       language, statement_type, context, verification_status,
       factual_assessment, publication_status, created_by, updated_by
     )
     VALUES (?, ?, ?, ?, 'day', 'en', 'announcement', ?, 'under_review',
             'not_assessed', 'draft', ?, ?)`,
    [
      publicId,
      politicianId,
      statement.quotation,
      statement.statementDate,
      statement.context,
      adminId,
      adminId,
    ],
  );

  await connection.execute(
    `INSERT INTO statement_sources (
       statement_id, source_type, url, publisher, publication_date, notes, created_by
     )
     VALUES (?, 'article', ?, ?, ?, ?, ?)`,
    [
      result.insertId,
      statement.source.url,
      statement.source.publisher,
      statement.source.publicationDate,
      statement.sourceNotes,
      adminId,
    ],
  );

  await recordAudit(connection, adminId, "statement", publicId, {
    action: "created as an unpublished seed draft",
    sourceUrl: statement.source.url,
  });
  return publicId;
}

const connection = await pool.getConnection();
try {
  await connection.beginTransaction();

  const [admins] = await connection.execute<AdminRow[]>(
    "SELECT id FROM admin_users WHERE is_active = TRUE ORDER BY id LIMIT 1",
  );
  const adminId = admins[0]?.id;
  if (!adminId) {
    throw new Error("Create an administrator with `npm run admin:bootstrap` before seeding.");
  }

  const nppId = await findOrCreateParty(connection, adminId, {
    slug: "national-peoples-power",
    name: "National People's Power",
    abbreviation: "NPP",
    sourceUrl: sources.nppManifesto.url,
  });
  const sjbId = await findOrCreateParty(connection, adminId, {
    slug: "samagi-jana-balawegaya",
    name: "Samagi Jana Balawegaya",
    abbreviation: "SJB",
    sourceUrl: sources.sjbManifesto.url,
  });

  const anuraId = await findOrCreatePolitician(connection, adminId, {
    name: "Anura Kumara Dissanayake",
    biography: "National People's Power presidential candidate in 2024.",
    sourceUrl: sources.nppManifesto.url,
  });
  const sajithId = await findOrCreatePolitician(connection, adminId, {
    name: "Sajith Premadasa",
    biography: "Samagi Jana Balawegaya presidential candidate in 2024.",
    sourceUrl: sources.sjbManifesto.url,
  });

  await addPartyHistory(connection, anuraId, nppId, sources.nppManifesto.url);
  await addPartyHistory(connection, sajithId, sjbId, sources.sjbManifesto.url);

  const draftIdsToSubmit: string[] = [];
  for (const statement of seedStatements) {
    const politicianId = statement.politician === "Anura Kumara Dissanayake" ? anuraId : sajithId;
    const draftId = await addDraftStatement(connection, adminId, politicianId, statement);
    if (draftId) draftIdsToSubmit.push(draftId);
  }

  await connection.commit();
  const editorialStore = new MySqlEditorialStore(pool);
  for (const draftId of draftIdsToSubmit) {
    await editorialStore.submitForReview(adminId, draftId);
  }
  console.log("Seed data is ready; pending sample drafts were submitted for review.");
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  connection.release();
  await pool.end();
}
