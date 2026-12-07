import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import argon2 from "argon2";
import type { Pool, RowDataPacket } from "mysql2/promise";

export interface AdminIdentity {
  id: number;
  email: string;
  displayName: string;
  role: string;
  permissions: string[];
}

interface AdminRow extends RowDataPacket {
  id: number;
  email: string;
  display_name: string;
  password_hash: string;
  role: string;
  permissions_json: string | string[];
}

interface SessionRow extends RowDataPacket {
  session_id: number;
  admin_user_id: number;
  id: number;
  csrf_token_hash: string;
  expires_at: Date;
  email: string;
  display_name: string;
  role: string;
  permissions_json: string | string[];
}

export interface CreatedAdminSession {
  token: string;
  csrfToken: string;
  identity: AdminIdentity;
}

export interface AdminSession {
  identity: AdminIdentity;
  csrfTokenHash: string;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createCsrfToken(sessionToken: string): string {
  return createHash("sha256")
    .update("archive-csrf:")
    .update(sessionToken)
    .digest("base64url");
}

function parsePermissions(value: string | string[]): string[] {
  const parsed: unknown = typeof value === "string" ? JSON.parse(value) : value;
  if (!Array.isArray(parsed) || !parsed.every((permission) => typeof permission === "string")) {
    throw new Error("Admin role contains invalid permissions");
  }
  return parsed;
}

function identityFromRow(row: AdminRow | SessionRow): AdminIdentity {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    permissions: parsePermissions(row.permissions_json),
  };
}

function safeEqualHex(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, "hex");
  const rightBuffer = Buffer.from(right, "hex");
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

export function verifyCsrfToken(token: string, expectedHash: string): boolean {
  return safeEqualHex(hashToken(token), expectedHash);
}

export class AdminAuthService {
  constructor(private readonly pool: Pool) {}

  async login(email: string, password: string): Promise<CreatedAdminSession | null> {
    await this.pool.execute("DELETE FROM admin_sessions WHERE expires_at <= CURRENT_TIMESTAMP(6)");
    const [rows] = await this.pool.execute<AdminRow[]>(
      `SELECT user.id, user.email, user.display_name, user.password_hash,
              role.name AS role, role.permissions_json
       FROM admin_users AS user
       JOIN admin_roles AS role ON role.id = user.role_id
       WHERE user.email = ? AND user.is_active = TRUE
       LIMIT 1`,
      [email.toLowerCase()],
    );
    const admin = rows[0];
    if (!admin || !(await argon2.verify(admin.password_hash, password))) {
      return null;
    }

    const token = randomBytes(32).toString("base64url");
    const csrfToken = createCsrfToken(token);
    const tokenHash = hashToken(token);
    const csrfTokenHash = hashToken(csrfToken);
    const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
    await this.pool.execute(
      `INSERT INTO admin_sessions (admin_user_id, session_token_hash, csrf_token_hash, expires_at)
       VALUES (?, ?, ?, ?)`,
      [admin.id, tokenHash, csrfTokenHash, expiresAt],
    );
    await this.pool.execute("UPDATE admin_users SET last_login_at = CURRENT_TIMESTAMP(6) WHERE id = ?", [admin.id]);

    return {
      token,
      csrfToken,
      identity: identityFromRow(admin),
    };
  }

  async getSession(token: string): Promise<AdminSession | null> {
    const [rows] = await this.pool.execute<SessionRow[]>(
      `SELECT session.id AS session_id, user.id, session.admin_user_id, session.csrf_token_hash,
              session.expires_at, user.email, user.display_name,
              role.name AS role, role.permissions_json
       FROM admin_sessions AS session
       JOIN admin_users AS user ON user.id = session.admin_user_id
       JOIN admin_roles AS role ON role.id = user.role_id
       WHERE session.session_token_hash = ? AND session.expires_at > CURRENT_TIMESTAMP(6)
         AND user.is_active = TRUE
       LIMIT 1`,
      [hashToken(token)],
    );
    const row = rows[0];
    if (!row) {
      return null;
    }
    await this.pool.execute("UPDATE admin_sessions SET last_seen_at = CURRENT_TIMESTAMP(6) WHERE id = ?", [row.session_id]);
    return { identity: identityFromRow(row), csrfTokenHash: row.csrf_token_hash };
  }

  async getCsrfToken(token: string): Promise<string> {
    const csrfToken = createCsrfToken(token);
    await this.pool.execute(
      `UPDATE admin_sessions
       SET csrf_token_hash = ?, last_seen_at = CURRENT_TIMESTAMP(6)
       WHERE session_token_hash = ? AND expires_at > CURRENT_TIMESTAMP(6)`,
      [hashToken(csrfToken), hashToken(token)],
    );
    return csrfToken;
  }

  async logout(token: string): Promise<void> {
    await this.pool.execute("DELETE FROM admin_sessions WHERE session_token_hash = ?", [hashToken(token)]);
  }
}
