import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import type {
  PartySummary,
  PoliticianListQuery,
  PoliticianListResult,
  PoliticianPosition,
  PoliticianProfile,
  PoliticianStore,
  PoliticianSummary,
} from "./types.js";
import { escapeLikeQuery } from "./query.js";

interface PoliticianRow extends RowDataPacket {
  public_id: string;
  full_name: string;
  full_name_si: string | null;
  full_name_ta: string | null;
  photograph_url: string | null;
  biography?: string | null;
  current_party: string | null;
  current_party_si: string | null;
  current_party_ta: string | null;
  current_position: string | null;
}

interface CountRow extends RowDataPacket {
  total: number;
}

interface PartyRow extends RowDataPacket {
  id: number;
  slug: string;
  name: string;
  name_si: string | null;
  name_ta: string | null;
}

interface PartyHistoryRow extends RowDataPacket {
  name: string;
  name_si: string | null;
  name_ta: string | null;
  start_date: string | null;
  end_date: string | null;
  is_current: number;
}

interface PositionRow extends RowDataPacket {
  title: string;
  constituency: string | null;
  start_date: string | null;
  end_date: string | null;
  is_current: number;
}

const politicianSelect = `
  SELECT
    p.public_id,
    p.full_name,
    p.full_name_si,
    p.full_name_ta,
    p.photograph_url,
    p.biography,
    (
      SELECT party.name
      FROM politician_party_history AS history
      JOIN political_parties AS party ON party.id = history.party_id
      WHERE history.politician_id = p.id AND history.is_current = TRUE
      ORDER BY history.start_date DESC, history.id DESC
      LIMIT 1
    ) AS current_party,
    (
      SELECT party.name_si
      FROM politician_party_history AS history
      JOIN political_parties AS party ON party.id = history.party_id
      WHERE history.politician_id = p.id AND history.is_current = TRUE
      ORDER BY history.start_date DESC, history.id DESC
      LIMIT 1
    ) AS current_party_si,
    (
      SELECT party.name_ta
      FROM politician_party_history AS history
      JOIN political_parties AS party ON party.id = history.party_id
      WHERE history.politician_id = p.id AND history.is_current = TRUE
      ORDER BY history.start_date DESC, history.id DESC
      LIMIT 1
    ) AS current_party_ta,
    (
      SELECT pos.title
      FROM politician_positions AS pos
      WHERE pos.politician_id = p.id AND pos.is_current = TRUE
      ORDER BY pos.start_date DESC, pos.id DESC
      LIMIT 1
    ) AS current_position
  FROM politicians AS p`;

function mapSummary(row: PoliticianRow): PoliticianSummary {
  return {
    id: row.public_id,
    fullName: row.full_name,
    fullNameSi: row.full_name_si,
    fullNameTa: row.full_name_ta,
    photographUrl: row.photograph_url,
    currentParty: row.current_party,
    currentPartySi: row.current_party_si,
    currentPartyTa: row.current_party_ta,
    currentPosition: row.current_position,
  };
}

function makeSearchPattern(query: string): string {
  return `%${escapeLikeQuery(query)}%`;
}

export class MySqlPoliticianStore implements PoliticianStore {
  constructor(private readonly pool: Pool) {}

  async list(query: PoliticianListQuery): Promise<PoliticianListResult> {
    const conditions: string[] = [];
    const parameters: Array<string | number> = [];

    if (query.q) {
      const pattern = makeSearchPattern(query.q);
      conditions.push(`(
        p.full_name LIKE ? ESCAPE '!'
        OR p.full_name_si LIKE ? ESCAPE '!'
        OR p.full_name_ta LIKE ? ESCAPE '!'
        OR EXISTS (
          SELECT 1
          FROM politician_party_history AS history
          JOIN political_parties AS party ON party.id = history.party_id
          WHERE history.politician_id = p.id
            AND (party.name LIKE ? ESCAPE '!' OR party.abbreviation LIKE ? ESCAPE '!')
        )
        OR EXISTS (
          SELECT 1
          FROM politician_positions AS pos
          WHERE pos.politician_id = p.id
            AND (pos.title LIKE ? ESCAPE '!' OR pos.constituency LIKE ? ESCAPE '!')
        )
      )`);
      parameters.push(pattern, pattern, pattern, pattern, pattern, pattern, pattern);
    }

    if (query.partyId !== undefined) {
      conditions.push(`EXISTS (
        SELECT 1
        FROM politician_party_history AS history
        WHERE history.politician_id = p.id AND history.party_id = ?
      )`);
      parameters.push(query.partyId);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const [countRows] = await this.pool.execute<CountRow[]>(
      `SELECT COUNT(*) AS total FROM politicians AS p ${where}`,
      parameters,
    );
    const total = Number(countRows[0]?.total ?? 0);
    const offset = (query.page - 1) * query.pageSize;
    const [rows] = await this.pool.execute<PoliticianRow[]>(
      `${politicianSelect} ${where} ORDER BY p.full_name ASC, p.id ASC LIMIT ? OFFSET ?`,
      [...parameters, query.pageSize, offset],
    );

    return {
      data: rows.map(mapSummary),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    };
  }

  async findByPublicId(publicId: string): Promise<PoliticianProfile | null> {
    const [rows] = await this.pool.execute<PoliticianRow[]>(
      `${politicianSelect} WHERE p.public_id = ? LIMIT 1`,
      [publicId],
    );
    const row = rows[0];
    if (!row) {
      return null;
    }

    const [partyRows] = await this.pool.execute<PartyHistoryRow[]>(
      `SELECT party.name, party.name_si, party.name_ta,
              history.start_date, history.end_date, history.is_current
       FROM politician_party_history AS history
       JOIN political_parties AS party ON party.id = history.party_id
       WHERE history.politician_id = (
         SELECT id FROM politicians WHERE public_id = ? LIMIT 1
       )
       ORDER BY history.start_date DESC, history.id DESC`,
      [publicId],
    );
    const [positionRows] = await this.pool.execute<PositionRow[]>(
      `SELECT title, constituency, start_date, end_date, is_current
       FROM politician_positions
       WHERE politician_id = (SELECT id FROM politicians WHERE public_id = ? LIMIT 1)
       ORDER BY start_date DESC, id DESC`,
      [publicId],
    );

    return {
      ...mapSummary(row),
      biography: row.biography ?? null,
      partyHistory: partyRows.map((party) => ({
        name: party.name,
        nameSi: party.name_si,
        nameTa: party.name_ta,
        startDate: party.start_date,
        endDate: party.end_date,
        isCurrent: Boolean(party.is_current),
      })),
      positions: positionRows.map((position): PoliticianPosition => ({
        title: position.title,
        constituency: position.constituency,
        startDate: position.start_date,
        endDate: position.end_date,
        isCurrent: Boolean(position.is_current),
      })),
    };
  }

  async listParties(): Promise<PartySummary[]> {
    const [rows] = await this.pool.execute<PartyRow[]>(
      `SELECT id, slug, name, name_si, name_ta
       FROM political_parties
       ORDER BY name ASC, id ASC`,
    );
    return rows.map((party) => ({
      id: party.id,
      slug: party.slug,
      name: party.name,
      nameSi: party.name_si,
      nameTa: party.name_ta,
    }));
  }

  async checkHealth(): Promise<void> {
    await this.pool.query("SELECT 1");
  }
}
