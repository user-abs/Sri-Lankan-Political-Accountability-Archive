import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import { escapeStatementSearch } from "./query.js";
import type {
  PublicStatement,
  PublicStatementSummary,
  StatementListQuery,
  StatementListResult,
  StatementStore,
  StatementType,
  StatementLanguage,
} from "./types.js";

interface StatementRow extends RowDataPacket {
  public_id: string;
  quotation: string;
  statement_date: string | null;
  language: StatementLanguage;
  statement_type: StatementType;
  verification_status: string;
  factual_assessment: string;
  location: string | null;
  context: string | null;
  published_at: string | null;
  politician_id: string;
  politician_name: string;
  politician_name_si: string | null;
  politician_name_ta: string | null;
  category_id: number | null;
  category_name: string | null;
  category_name_si: string | null;
  category_name_ta: string | null;
}

interface CountRow extends RowDataPacket {
  total: number;
}

interface SourceRow extends RowDataPacket {
  source_type: PublicStatement["sources"][number]["type"];
  url: string;
  publisher: string | null;
  publication_date: string | null;
  archived_url: string | null;
}

const statementSelect = `
  SELECT statement.public_id, statement.quotation, statement.statement_date,
         statement.language, statement.statement_type, statement.verification_status,
         statement.factual_assessment, statement.location, statement.context,
         statement.published_at, politician.public_id AS politician_id,
         politician.full_name AS politician_name,
         politician.full_name_si AS politician_name_si,
         politician.full_name_ta AS politician_name_ta, category.id AS category_id,
         category.name AS category_name, category.name_si AS category_name_si,
         category.name_ta AS category_name_ta
  FROM statements AS statement
  JOIN politicians AS politician ON politician.id = statement.politician_id
  LEFT JOIN statement_categories AS category ON category.id = statement.category_id`;

function mapSummary(row: StatementRow): PublicStatementSummary {
  return {
    id: row.public_id,
    quotation: row.quotation,
    statementDate: row.statement_date,
    language: row.language,
    statementType: row.statement_type,
    verificationStatus: row.verification_status,
    factualAssessment: row.factual_assessment,
    politician: {
      id: row.politician_id,
      name: row.politician_name,
      nameSi: row.politician_name_si,
      nameTa: row.politician_name_ta,
    },
    category: row.category_id === null || row.category_name === null
      ? null
      : {
          id: row.category_id,
          name: row.category_name,
          nameSi: row.category_name_si,
          nameTa: row.category_name_ta,
        },
  };
}

export class MySqlStatementStore implements StatementStore {
  constructor(private readonly pool: Pool) {}

  async listPublic(query: StatementListQuery): Promise<StatementListResult> {
    const conditions = ["statement.publication_status = 'published'"];
    const values: Array<string | number> = [];

    if (query.q) {
      const like = `%${escapeStatementSearch(query.q)}%`;
      conditions.push("(statement.quotation LIKE ? ESCAPE '!' OR politician.full_name LIKE ? ESCAPE '!')");
      values.push(like, like);
    }
    if (query.politician) {
      conditions.push("politician.public_id = ?");
      values.push(query.politician);
    }
    if (query.categoryId !== undefined) {
      conditions.push("statement.category_id = ?");
      values.push(query.categoryId);
    }
    if (query.statementType) {
      conditions.push("statement.statement_type = ?");
      values.push(query.statementType);
    }
    if (query.language) {
      conditions.push("statement.language = ?");
      values.push(query.language);
    }
    if (query.from) {
      conditions.push("statement.statement_date >= ?");
      values.push(query.from);
    }
    if (query.to) {
      conditions.push("statement.statement_date <= ?");
      values.push(query.to);
    }

    const where = `WHERE ${conditions.join(" AND ")}`;
    const [countRows] = await this.pool.execute<CountRow[]>(
      `SELECT COUNT(*) AS total
       FROM statements AS statement
       JOIN politicians AS politician ON politician.id = statement.politician_id
       ${where}`,
      values,
    );
    const total = Number(countRows[0]?.total ?? 0);
    const [rows] = await this.pool.execute<StatementRow[]>(
      `${statementSelect} ${where}
       ORDER BY statement.statement_date DESC, statement.published_at DESC, statement.id DESC
       LIMIT ? OFFSET ?`,
      [...values, query.pageSize, (query.page - 1) * query.pageSize],
    );
    return {
      data: rows.map(mapSummary),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    };
  }

  async findPublic(publicId: string): Promise<PublicStatement | null> {
    const [rows] = await this.pool.execute<StatementRow[]>(
      `${statementSelect}
       WHERE statement.public_id = ? AND statement.publication_status = 'published'
       LIMIT 1`,
      [publicId],
    );
    const row = rows[0];
    if (!row) return null;

    const [sourceRows] = await this.pool.execute<SourceRow[]>(
      `SELECT source_type, url, publisher, publication_date, archived_url
       FROM statement_sources
       WHERE statement_id = (SELECT id FROM statements WHERE public_id = ? LIMIT 1)
       ORDER BY id ASC`,
      [publicId],
    );
    return {
      ...mapSummary(row),
      location: row.location,
      context: row.context,
      publishedAt: row.published_at,
      sources: sourceRows.map((source) => ({
        type: source.source_type,
        url: source.url,
        publisher: source.publisher,
        publicationDate: source.publication_date,
        archivedUrl: source.archived_url,
      })),
    };
  }
}
